import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    initiateSocketConnection,
    disconnectSocket,
    subscribeToMessages,
    subscribeToReadStatus,
    sendMessage,
    fetchMessages,
    markAsRead as socketMarkAsRead,
    getSocket
} from '../services/socket';
import { fetchPreferences, savePreferences, clearChatMessages, sendVoiceMessageApi } from '../services/api';
import { Phone } from 'lucide-react';
import CallOverlay from '../components/CallOverlay';
import { subscribeToCallEvents, unsubscribeFromCallEvents } from '../services/socket';
import MessageBubble from '../components/MessageBubble';

import { languages } from '../config/languages';
import { ArrowLeft, Send, MoreVertical, Paperclip, Smile, Trash2, Search, ChevronDown, Check, Mic, Square, Video } from 'lucide-react';

const Chat = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [inputText, setInputText] = useState('');
    const [messages, setMessages] = useState([]);
    const [showMenu, setShowMenu] = useState(false);
    const [targetLang, setTargetLang] = useState('en-US');
    const [sourceLang, setSourceLang] = useState('en-US');
    const [isSourceLangOpen, setIsSourceLangOpen] = useState(false);
    const [isTargetLangOpen, setIsTargetLangOpen] = useState(false);
    const [langSearch, setLangSearch] = useState('');
    const messagesEndRef = useRef(null);
    const sourceDropdownRef = useRef(null);
    const targetDropdownRef = useRef(null);

    // Call System State
    const [showCallOverlay, setShowCallOverlay] = useState(false);
    const [callState, setCallState] = useState('idle'); // 'calling', 'incoming'
    const [currentCallType, setCurrentCallType] = useState('voice'); // 'voice' | 'video'


    // Voice Recording States (Browser Speech Recognition)
    const [isRecording, setIsRecording] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [recognizedText, setRecognizedText] = useState('');
    const recognitionRef = useRef(null);
    const accumulatedTextRef = useRef(''); // Track accumulated text across closures

    const contactName = user?.name === 'Rohith' ? 'Raja' : 'Rohith';

    const filteredLanguages = languages.filter(l =>
        l.name.toLowerCase().includes(langSearch.toLowerCase()) ||
        l.nativeName.toLowerCase().includes(langSearch.toLowerCase()) ||
        l.code.toLowerCase().includes(langSearch.toLowerCase())
    );

    const selectedLangObj = languages.find(l => l.code === targetLang) || languages[0];

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (sourceDropdownRef.current && !sourceDropdownRef.current.contains(event.target)) {
                setIsSourceLangOpen(false);
            }
            if (targetDropdownRef.current && !targetDropdownRef.current.contains(event.target)) {
                setIsTargetLangOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const markAsRead = () => {
        socketMarkAsRead(user.name, contactName);
    };

    const clearChat = async () => {
        if (!window.confirm('Are you sure you want to clear this chat?')) return;
        try {
            await clearChatMessages(user.name, contactName);
            setMessages([]);
            setShowMenu(false);
        } catch (err) {
            console.error('Error clearing chat:', err);
        }
    };

    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }

        // Load Persistent Preferences
        fetchPreferences(user.username || user.name).then(data => {
            if (data.preferences) {
                if (data.preferences.textSendLang) setSourceLang(data.preferences.textSendLang); // Using same for voice/text source
                if (data.preferences.listeningLang) setTargetLang(data.preferences.listeningLang);
            }
        }).catch(err => console.error("Failed to load preferences", err));

        const socket = initiateSocketConnection(user.name);

        socket.on('all_messages', (data) => {
            setMessages(data);
            markAsRead();
        });

        fetchMessages();

        subscribeToMessages((err, msg) => {
            if (err) return;
            if ((msg.from === contactName && msg.to === user.name) || (msg.from === user.name && msg.to === contactName)) {
                setMessages(prev => {
                    const exists = prev.some(m => m.timestamp === msg.timestamp && (m.originalText === msg.originalText || m.text === msg.text));
                    if (exists) return prev;
                    return [...prev, msg];
                });
                markAsRead();
            }
        });

        subscribeToReadStatus((err, data) => {
            if (err) return;
            if (data.by === contactName) {
                setMessages(prev => prev.map(m => m.from === user.name ? { ...m, read: true } : m));
            }
        });

        // Listen for Incoming Calls
        subscribeToCallEvents({
            onIncoming: (data) => {
                console.log('Incoming Call:', data);
                if (!showCallOverlay) {
                    setCallState('incoming');
                    setCurrentCallType(data.callType || 'voice');
                    setShowCallOverlay(true);
                }
            }
        });

        return () => {
            socket.off('all_messages');
            // We only clear the incoming listener here, keeping the rest for potential overlay
            socket.off('call:incoming');
        };
    }, [user, navigate, contactName, showCallOverlay]);

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = (e) => {
        if (e) e.preventDefault();
        if (!inputText.trim()) return;

        const newMessage = {
            from: user.name,
            to: contactName,
            text: inputText,
            originalText: inputText,
            translatedText: inputText, // Placeholder
            targetLang: targetLang,
            sourceLang: sourceLang, // Voice & Text Source
            timestamp: new Date().toISOString(),
            read: false
        };

        sendMessage(newMessage);
        setMessages(prev => [...prev, newMessage]);
        setInputText('');
    };


    const sendVoiceMessage = async (text) => {
        console.log('sendVoiceMessage called with:', text);

        if (!text || !text.trim()) {
            console.error('No text provided to sendVoiceMessage');
            alert('No speech recognized');
            return;
        }

        try {
            // Extract base language code (e.g., 'en' from 'en-US')
            const sourceLangCode = sourceLang.split('-')[0];
            const targetLangCode = targetLang.split('-')[0];

            const payload = {
                from: user.name,
                to: contactName,
                recognizedText: text,
                sourceLang: sourceLangCode,
                targetLang: targetLangCode,
                type: 'voice'
            };

            console.log('Sending voice message payload:', payload);

            const data = await sendVoiceMessageApi(payload);
            console.log('Response data:', data);

            if (data.success) {
                // Backend already emitted socket event to receiver
                // We add it to our own message list
                setMessages(prev => [...prev, data.message]);
                setRecognizedText('');
            } else {
                alert('Failed to send voice message: ' + data.message);
            }
        } catch (err) {
            console.error('Error sending voice message:', err);
            alert('Error sending voice message');
        }
    };

    const startRecording = () => {
        // 1️⃣ Browser Compatibility Check
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            alert('Speech Recognition is not supported in this browser. Use Chrome or Edge.');
            return;
        }

        // 2️⃣ Create Recognition Instance ON DEMAND (inside user gesture)
        const recognition = new SpeechRecognition();
        recognition.lang = sourceLang; // ex: "te-IN"
        recognition.continuous = true; // Allow continuous recording until manually stopped
        recognition.interimResults = true; // Show interim results while speaking

        // 3️⃣ Set up lifecycle events
        recognition.onstart = () => {
            console.log('🎤 Speech recognition started');
            setIsListening(true);
            setIsRecording(true);
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            let finalTranscript = '';

            // Collect all results
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }

            // Update recognized text with interim results for visual feedback
            if (interimTranscript) {
                setRecognizedText(accumulatedTextRef.current + interimTranscript);
                console.log('🎙️ Interim:', interimTranscript);
            }

            // Store final results in ref
            if (finalTranscript) {
                accumulatedTextRef.current += finalTranscript;
                setRecognizedText(accumulatedTextRef.current);
                console.log('📝 Final segment:', finalTranscript);
            }
        };

        recognition.onerror = (event) => {
            console.error('❌ Speech recognition error:', event.error);
            setIsListening(false);
            setIsRecording(false);

            let errorMessage = 'Speech recognition failed';
            if (event.error === 'no-speech') {
                errorMessage = 'No speech detected. Please try again.';
            } else if (event.error === 'not-allowed') {
                errorMessage = 'Microphone access denied. Please allow microphone access.';
            } else if (event.error === 'network') {
                errorMessage = 'Network error. Please check your connection.';
            }

            alert(errorMessage);
        };

        recognition.onend = () => {
            console.log('⛔ Speech recognition ended');

            // Send the voice message with accumulated text from ref
            const finalText = accumulatedTextRef.current.trim();
            if (finalText) {
                console.log('📝 Recognized text:', finalText);
                sendVoiceMessage(finalText);
                console.log('📤 Voice message sent');
            }

            setIsListening(false);
            setIsRecording(false);
        };

        // Store reference for cleanup
        recognitionRef.current = recognition;

        // Start recording (inside user gesture)
        try {
            setRecognizedText('');
            accumulatedTextRef.current = ''; // Reset accumulated text
            recognition.start();
        } catch (err) {
            console.error('Error starting speech recognition:', err);
            setIsRecording(false);
            setIsListening(false);
            alert('Failed to start speech recognition');
        }
    };

    const stopRecording = () => {
        if (recognitionRef.current && (isRecording || isListening)) {
            try {
                recognitionRef.current.stop();
                console.log('🛑 Manually stopped recording');
            } catch (err) {
                console.error('Error stopping recognition:', err);
            }
            setIsRecording(false);
            setIsListening(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-wa-chat-bg max-w-2xl mx-auto border-x border-gray-200 relative overflow-hidden">
            <div
                className="absolute inset-0 opacity-[0.03] pointer-events-none z-0"
                style={{
                    backgroundImage: `radial-gradient(#000 1px, transparent 1px)`,
                    backgroundSize: '20px 20px'
                }}
            ></div>

            <div className="bg-[#f0f2f5] p-3 flex items-center justify-between border-b border-gray-300 z-10 shadow-sm">
                <div className="flex items-center space-x-3">
                    <ArrowLeft
                        className="text-gray-600 cursor-pointer hover:text-gray-900"
                        onClick={() => navigate('/contacts')}
                    />
                    <div className="w-10 h-10 bg-wa-teal rounded-full flex items-center justify-center text-white font-bold shadow-sm">
                        {contactName.charAt(0)}
                    </div>
                    <div>
                        <h3 className="font-semibold text-gray-800 leading-tight">{contactName}</h3>
                        <span className="text-[11px] text-green-600 font-medium">online</span>
                    </div>
                </div>
                <div className="flex items-center space-x-4 relative">
                    <button
                        onClick={() => {
                            setCallState('calling');
                            setCurrentCallType('voice');
                            setShowCallOverlay(true);
                        }}
                        className="p-2 rounded-full hover:bg-gray-200 text-wa-teal transition"
                        title="Voice Call"
                    >
                        <Phone size={24} />
                    </button>
                    <button
                        onClick={() => {
                            setCallState('calling');
                            setCurrentCallType('video');
                            setShowCallOverlay(true);
                        }}
                        className="p-2 rounded-full hover:bg-gray-200 text-wa-teal transition"
                        title="Video Call"
                    >
                        <Video size={24} />
                    </button>
                    <MoreVertical
                        className="text-gray-600 w-5 h-5 cursor-pointer hover:text-gray-900"
                        onClick={() => setShowMenu(!showMenu)}
                    />
                    {showMenu && (
                        <div className="absolute right-0 top-8 bg-white shadow-lg border border-gray-200 rounded-md py-2 w-40 z-20">
                            <button
                                onClick={clearChat}
                                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-50 flex items-center space-x-2"
                            >
                                <Trash2 size={14} />
                                <span>Clear Chat</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 z-10 custom-scrollbar">
                {messages.map((msg, index) => (
                    <MessageBubble
                        key={index}
                        message={msg}
                        isSender={msg.from === user.name}
                    />
                ))}
                <div ref={messagesEndRef} />
            </div>

            <form
                onSubmit={handleSend}
                className="bg-[#f0f2f5] p-3 flex flex-col space-y-2 z-10"
            >
                <div className="flex items-center space-x-2 relative">
                    <div className="flex space-x-3 px-1">
                        <Smile className="text-gray-500 w-6 h-6 cursor-pointer hover:text-gray-700" />
                        <Paperclip className="text-gray-500 w-6 h-6 cursor-pointer hover:text-gray-700" />
                    </div>

                    <div className="flex-1 flex items-center bg-white rounded-lg px-3 shadow-sm border border-transparent focus-within:border-gray-200">
                        {/* Source Language Selector (Voice & Text) */}
                        <div className="relative mr-1" ref={sourceDropdownRef}>
                            <button
                                type="button"
                                onClick={() => setIsSourceLangOpen(!isSourceLangOpen)}
                                className="flex items-center space-x-1 text-[11px] font-bold text-blue-600 border-r border-gray-100 pr-2 outline-none hover:bg-gray-50 rounded px-1"
                                title="Your Language (Voice & Text)"
                            >
                                <span>🗣️ {sourceLang.split('-')[0].toUpperCase()}</span>
                                <ChevronDown size={10} />
                            </button>

                            {isSourceLangOpen && (
                                <div className="absolute bottom-full left-0 mb-2 w-48 bg-white shadow-xl border border-gray-200 rounded-lg overflow-hidden flex flex-col z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
                                    <div className="p-2 border-b border-gray-100 flex items-center bg-blue-50">
                                        <Search size={14} className="text-gray-400 mr-2" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder="Search speaking language..."
                                            className="w-full bg-transparent text-xs outline-none"
                                            value={langSearch}
                                            onChange={(e) => setLangSearch(e.target.value)}
                                        />
                                    </div>
                                    <div className="max-h-48 overflow-y-auto">
                                        {filteredLanguages.length > 0 ? (
                                            filteredLanguages.map(lang => (
                                                <button
                                                    key={lang.code}
                                                    type="button"
                                                    onClick={() => {
                                                        setLangSearch('');
                                                        const newLang = lang.code;
                                                        setSourceLang(newLang);
                                                        savePreferences(user.name, { textSendLang: newLang, voiceSendLang: newLang, listeningLang: targetLang });
                                                    }}
                                                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition-colors ${sourceLang === lang.code ? 'text-blue-600 font-semibold bg-blue-50' : 'text-gray-700'
                                                        }`}
                                                >
                                                    <div className="flex flex-col">
                                                        <span>{lang.name}</span>
                                                        <span className="text-[10px] opacity-50">{lang.nativeName}</span>
                                                    </div>
                                                    {sourceLang === lang.code && <Check size={12} />}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-4 text-center text-xs text-gray-400 italic">
                                                No languages found
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Target Language Selector (Translation) */}
                        <div className="relative mr-2" ref={targetDropdownRef}>
                            <button
                                type="button"
                                onClick={() => setIsTargetLangOpen(!isTargetLangOpen)}
                                className="flex items-center space-x-1 text-[11px] font-bold text-wa-teal border-r border-gray-100 pr-2 outline-none hover:bg-gray-50 rounded px-1"
                                title="Translate text & voice to..."
                            >
                                <span>🌐 {targetLang.split('-')[0].toUpperCase()}</span>
                                <ChevronDown size={10} />
                            </button>

                            {isTargetLangOpen && (
                                <div className="absolute bottom-full left-0 mb-2 w-48 bg-white shadow-xl border border-gray-200 rounded-lg overflow-hidden flex flex-col z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
                                    <div className="p-2 border-b border-gray-100 flex items-center bg-teal-50">
                                        <Search size={14} className="text-gray-400 mr-2" />
                                        <input
                                            autoFocus
                                            type="text"
                                            placeholder="Search target language..."
                                            className="w-full bg-transparent text-xs outline-none"
                                            value={langSearch}
                                            onChange={(e) => setLangSearch(e.target.value)}
                                        />
                                    </div>
                                    <div className="max-h-48 overflow-y-auto">
                                        {filteredLanguages.length > 0 ? (
                                            filteredLanguages.map(lang => (
                                                <button
                                                    key={lang.code}
                                                    type="button"
                                                    onClick={() => {
                                                        setLangSearch('');
                                                        const newLang = lang.code;
                                                        setTargetLang(newLang);
                                                        savePreferences(user.name, { textSendLang: sourceLang, voiceSendLang: sourceLang, listeningLang: newLang });
                                                    }}
                                                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-gray-50 transition-colors ${targetLang === lang.code ? 'text-wa-teal font-semibold bg-teal-50' : 'text-gray-700'
                                                        }`}
                                                >
                                                    <div className="flex flex-col">
                                                        <span>{lang.name}</span>
                                                        <span className="text-[10px] opacity-50">{lang.nativeName}</span>
                                                    </div>
                                                    {targetLang === lang.code && <Check size={12} />}
                                                </button>
                                            ))
                                        ) : (
                                            <div className="px-3 py-4 text-center text-xs text-gray-400 italic">
                                                No languages found
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <input
                            type="text"
                            placeholder={isListening ? "Listening..." : isRecording ? "Processing..." : "Type a message"}
                            className={`flex-1 bg-transparent py-2.5 text-sm outline-none ${isListening ? 'text-blue-500 font-bold animate-pulse' : ''}`}
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            disabled={isRecording || isListening}
                        />
                    </div>

                    {inputText.trim() ? (
                        <button
                            type="submit"
                            className="p-2.5 rounded-full bg-wa-teal hover:bg-wa-dark-green text-white transition-all shadow-md flex items-center justify-center"
                        >
                            <Send className="w-5 h-5" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={isRecording ? stopRecording : startRecording}
                            className={`p-2.5 rounded-full transition-all flex items-center justify-center shadow-md ${isRecording || isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-wa-teal hover:bg-wa-dark-green text-white'
                                }`}
                        >
                            {isRecording || isListening ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                        </button>
                    )}
                </div>
                <div className="text-[10px] text-gray-500 px-16 italic flex items-center space-x-1">
                    <span>🗣️ You: <span className="font-semibold text-blue-600">{languages.find(l => l.code === sourceLang)?.name || 'English'}</span></span>
                    <span className="mx-1 text-gray-300">|</span>
                    <span>🌐 Translating to: <span className="font-semibold text-wa-teal">{languages.find(l => l.code === targetLang)?.name || 'English'}</span></span>
                </div>
            </form>
            {showCallOverlay && (
                <CallOverlay
                    currentUser={user}
                    contactName={contactName}
                    initialCallState={callState}
                    callType={currentCallType}
                    onClose={() => {
                        setShowCallOverlay(false);
                        setCallState('idle');
                    }}
                    targetLang={targetLang} // User listens in this language
                    sourceLang={sourceLang} // User speaks in this language
                />
            )}
        </div>
    );
};

export default Chat;
