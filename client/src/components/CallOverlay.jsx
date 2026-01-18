import React, { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, Globe, Video, VideoOff, ChevronDown, Activity } from 'lucide-react';
import {
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    sendAudioText,
    sendWebrtcOffer,
    sendWebrtcAnswer,
    sendIceCandidate,
    subscribeToCallEvents,
    unsubscribeFromCallEvents,
    updateListeningLang,
    sendAudioChunk,
    clearAllCallListeners,
    getSocket
} from '../services/socket';
import { savePreferences } from '../services/api';
import { initAudioContext, playTranslatedAudio } from '../services/audioManager';
import { languages } from '../config/languages';

const CallOverlay = ({
    currentUser,
    contactName,
    initialCallState, // 'calling' | 'incoming'
    callType = 'voice', // 'voice' | 'video'
    onClose,
    targetLang, // The language THIS user wants to LISTEN in
    sourceLang  // The language THIS user SPEAKS in
}) => {
    // Call Status
    const [status, setStatus] = useState(initialCallState === 'incoming' ? 'ringing' : 'dialing');
    const [readyToCall, setReadyToCall] = useState(initialCallState === 'incoming');
    const statusRef = useRef(status);
    useEffect(() => { statusRef.current = status; }, [status]);

    const handleStartDialing = () => {
        setReadyToCall(true);
        startCall({
            from: currentUser.name,
            to: contactName,
            listeningLang: preferredLang.split('-')[0],
            callType
        });
    };

    // Media States
    const [micEnabled, setMicEnabled] = useState(true);
    const micEnabledRef = useRef(true);
    useEffect(() => { micEnabledRef.current = micEnabled; }, [micEnabled]);

    const [videoEnabled, setVideoEnabled] = useState(callType === 'video');
    const [remoteSpeaking, setRemoteSpeaking] = useState(false);
    const [mediaReady, setMediaReady] = useState(false);
    const [isSTTActive, setIsSTTActive] = useState(false);

    // Data States
    const [lastSubtitle, setLastSubtitle] = useState('');
    const [subtitleLang, setSubtitleLang] = useState('en');
    const [preferredLang, setPreferredLang] = useState(targetLang || 'en-US'); // Listening Language
    const [speakingLang, setSpeakingLang] = useState(sourceLang || 'en-US'); // Speaking Language
    const [partnerListeningLang, setPartnerListeningLang] = useState('en'); // What the OTHER person hears
    const [showLangMenu, setShowLangMenu] = useState(false);
    const [langMenuMode, setLangMenuMode] = useState('listening'); // 'listening' | 'speaking'
    const [audioLocked, setAudioLocked] = useState(false);
    const partnerListeningLangRef = useRef('en');
    useEffect(() => { partnerListeningLangRef.current = partnerListeningLang; }, [partnerListeningLang]);

    // Refs
    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);
    const peerConnectionRef = useRef(null);
    const localStreamRef = useRef(null);
    const recognitionRef = useRef(null);
    const isComponentMounted = useRef(true);

    // Initial Setup
    useEffect(() => {
        isComponentMounted.current = true;
        console.log(`[CallOverlay] Mounted. InitialState: ${initialCallState}, Type: ${callType}`);

        if (initialCallState === 'calling') {
            initAudioContext().catch(err => {
                console.warn("AudioContext auto-init failed (expected if no gesture):", err);
                setAudioLocked(true);
            });
        } else {
            // If incoming, we should still ensure server knows our listening lang
            updateListeningLang({
                username: currentUser.name,
                listeningLang: preferredLang.split('-')[0]
            });
        }

        initializeMedia();

        const handlers = {
            onIncoming: (data) => {
                console.log('Incoming call handler triggered', data);
                if (data.listeningLang) setPartnerListeningLang(data.listeningLang.split('-')[0]);
            },
            onAccepted: async (data) => {
                console.log('Call accepted by remote. Partner listens in:', data.listeningLang);
                if (data.listeningLang) setPartnerListeningLang(data.listeningLang.split('-')[0]);
                if (statusRef.current === 'dialing' || statusRef.current === 'ringing') {
                    setStatus('connected');
                    await createPeerConnection(true);
                }
            },
            onRejected: () => {
                console.log('Call rejected by remote.');
                endCallSequence();
            },
            onEnded: () => {
                console.log('Call ended by remote.');
                endCallSequence();
            },
            onAudioTranslated: async (data) => {
                console.log('Received audio:translated!', data.translatedText);
                if (data.translatedText) {
                    setLastSubtitle(data.translatedText);
                    setSubtitleLang(data.targetLang);

                    if (window.subtitleTimeout) clearTimeout(window.subtitleTimeout);
                    window.subtitleTimeout = setTimeout(() => {
                        setLastSubtitle('');
                    }, 5000);
                }

                try {
                    const audioSrc = data.audioBase64 || data.audioUrl;
                    if (!audioSrc) return;

                    console.log("Playing translated audio...");
                    const audioEl = await playTranslatedAudio(audioSrc);
                    setRemoteSpeaking(true);

                    if (remoteVideoRef.current) remoteVideoRef.current.volume = 0.2;

                    audioEl.onended = () => {
                        setRemoteSpeaking(false);
                        if (remoteVideoRef.current) remoteVideoRef.current.volume = 1.0;
                    };
                    setAudioLocked(false);
                } catch (err) {
                    console.error("Audio playback blocked:", err);
                    setAudioLocked(true);
                }
            },
            onWebrtcOffer: async (data) => {
                console.log('Received WebRTC Offer');
                if (statusRef.current === 'ringing') setStatus('connected');

                await createPeerConnection(false);
                if (peerConnectionRef.current) {
                    await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(data.offer));
                    const answer = await peerConnectionRef.current.createAnswer();
                    await peerConnectionRef.current.setLocalDescription(answer);
                    sendWebrtcAnswer({ to: contactName, answer });
                }
            },
            onLanguageSynced: (data) => {
                console.log(`[Call] Partner ${data.from} now listening in: ${data.listeningLang}`);
                setPartnerListeningLang(data.listeningLang.split('-')[0]);
            },
            onWebrtcAnswer: async (data) => {
                console.log('Received WebRTC Answer');
                if (peerConnectionRef.current) {
                    await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
                }
            },
            onIceCandidate: async (data) => {
                if (peerConnectionRef.current) {
                    try {
                        await peerConnectionRef.current.addIceCandidate(data.candidate);
                    } catch (e) {
                        console.error('Error adding ICE candidate', e);
                    }
                }
            }
        };

        subscribeToCallEvents(handlers);

        return () => {
            console.log("[CallOverlay] Unmounting/Cleaning up...");
            isComponentMounted.current = false;
            clearAllCallListeners();
            cleanupMedia();
        };
    }, []);

    const initializeMedia = async () => {
        try {
            const constraints = {
                audio: true,
                video: callType === 'video' ? true : false
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            localStreamRef.current = stream;
            setMediaReady(true);
            console.log('Local media stream active');

            if (localVideoRef.current && callType === 'video') {
                localVideoRef.current.srcObject = stream;
            }

            if (peerConnectionRef.current) {
                stream.getTracks().forEach(track => {
                    peerConnectionRef.current.addTrack(track, stream);
                });
            }
        } catch (err) {
            console.error('Media access error:', err);
            alert("Could not access microphone/camera. Please check permissions.");
        }
    };

    const createPeerConnection = async (isInitiator) => {
        if (peerConnectionRef.current) return;

        const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                sendIceCandidate({ to: contactName, candidate: event.candidate });
            }
        };

        pc.ontrack = (event) => {
            const remoteStream = event.streams[0];
            if (event.track.kind === 'video' && remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = remoteStream;
            }
        };

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(track => {
                pc.addTrack(track, localStreamRef.current);
            });
        }

        peerConnectionRef.current = pc;

        if (isInitiator) {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendWebrtcOffer({ to: contactName, offer });
        }
    };

    const cleanupMedia = () => {
        stopRecognition();
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach(t => t.stop());
        }
        if (peerConnectionRef.current) {
            peerConnectionRef.current.close();
        }
    };

    // ----------------------------------------------------------------
    // STT Pipeline - Simplified to avoid infinite loops
    // (Using recognitionRef declared above in Refs section)

    const startRecognition = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert("Speech recognition not supported in this browser.");
            return;
        }

        if (isSTTActive) {
            console.log("[STT] Already active, ignoring start request.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = speakingLang;
        recognition.continuous = false; // We use false to handle one sentence at a time safely
        recognition.interimResults = true;

        recognition.onstart = () => {
            console.log(`[STT] Manual Start: [${speakingLang}]`);
            setIsSTTActive(true);
        };

        recognition.onresult = (event) => {
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }

            if (finalTranscript) {
                const text = finalTranscript.trim();
                console.log(`[STT] Recognized: "${text}"`);
                setLastSubtitle(text);
                if (window.subtitleTimeout) clearTimeout(window.subtitleTimeout);
                window.subtitleTimeout = setTimeout(() => setLastSubtitle(''), 5000);

                sendAudioText({
                    from: currentUser.name,
                    to: contactName,
                    text: text,
                    sourceLang: speakingLang.split('-')[0],
                    targetLang: partnerListeningLangRef.current
                });
            }
        };

        recognition.onerror = (event) => {
            console.error("[STT] Error:", event.error);
            setIsSTTActive(false);
        };

        recognition.onend = () => {
            console.log("[STT] Finished.");
            setIsSTTActive(false);
            recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        try {
            recognition.start();
        } catch (e) {
            console.error("[STT] Failed to start:", e);
            setIsSTTActive(false);
        }
    };

    const stopRecognition = () => {
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch (e) { }
            recognitionRef.current = null;
        }
        setIsSTTActive(false);
    };

    // Sync changes to server for real-time translation updates
    useEffect(() => {
        if (status === 'connected') {
            console.log(`[Call:Sync] Updating server listening language to: ${preferredLang}`);
            updateListeningLang({
                username: currentUser.name,
                listeningLang: preferredLang.split('-')[0]
            });

            // Persist to user preferences
            savePreferences(currentUser.name, {
                listeningLang: preferredLang,
                textSendLang: speakingLang,
                voiceSendLang: speakingLang
            });
        }
    }, [preferredLang, status, currentUser.name, speakingLang]);

    // Clean up on unmount
    useEffect(() => {
        return () => stopRecognition();
    }, []);

    // ----------------------------------------------------------------
    // Handlers
    // ----------------------------------------------------------------

    const handleAccept = async () => {
        try { await initAudioContext(); setAudioLocked(false); } catch (e) { setAudioLocked(true); }
        const cleanLang = preferredLang.split('-')[0];
        console.log(`[Call:Accept] Accepting call with listening language: ${cleanLang}`);
        acceptCall({ from: currentUser.name, to: contactName, listeningLang: cleanLang });
        setStatus('connected');
    };

    const handleHangup = () => {
        if (status === 'ringing') rejectCall({ from: currentUser.name, to: contactName });
        else endCall({ from: currentUser.name, to: contactName });
        endCallSequence();
    };

    const endCallSequence = () => {
        setStatus('ended');
        cleanupMedia();
        setTimeout(onClose, 1500);
    };

    const handleUnlockAudio = async () => {
        try { await initAudioContext(); setAudioLocked(false); } catch (e) { }
    };

    return (
        <div className="fixed inset-0 bg-black z-50 flex flex-col animate-in fade-in duration-300">
            {/* Main Area */}
            <div className="relative flex-1 bg-gray-900 flex items-center justify-center">
                {/* Remote Video */}
                <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className={`w-full h-full object-cover absolute inset-0 transition-opacity ${status === 'connected' && callType === 'video' ? 'opacity-100' : 'opacity-0'}`}
                    muted={true}
                />

                {/* Status Indicator */}
                {status !== 'connected' && (
                    <div className="z-10 text-center px-6">
                        <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                            <span className="text-3xl text-white font-bold">{contactName.charAt(0)}</span>
                        </div>
                        <p className="text-white text-xl font-medium mb-2">
                            {status === 'dialing' ? (readyToCall ? 'Calling...' : 'Set Up Your Call') : status === 'ringing' ? 'Incoming Call...' : 'Connecting...'}
                        </p>

                        {(status === 'ringing' || (status === 'dialing' && !readyToCall)) && (
                            <div className="mt-6 animate-in slide-in-from-bottom-4 duration-500">
                                <p className="text-gray-400 text-[10px] uppercase tracking-[0.2em] mb-4">You will listen in:</p>
                                <div className="grid grid-cols-2 gap-3 max-w-[280px] mx-auto">
                                    {[
                                        { code: 'en-US', name: 'English' },
                                        { code: 'te-IN', name: 'Telugu' },
                                        { code: 'ta-IN', name: 'Tamil' },
                                        { code: 'hi-IN', name: 'Hindi' }
                                    ].map(lang => (
                                        <button
                                            key={lang.code}
                                            onClick={() => setPreferredLang(lang.code)}
                                            className={`py-3 rounded-xl text-xs font-bold transition-all border ${preferredLang === lang.code
                                                ? 'bg-wa-teal border-wa-teal text-white shadow-[0_0_15px_rgba(37,211,102,0.4)] scale-105'
                                                : 'bg-gray-800/50 border-gray-700 text-gray-400 hover:border-gray-500'
                                                }`}
                                        >
                                            {lang.name}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    onClick={() => { setLangMenuMode('listening'); setShowLangMenu(true); }}
                                    className="mt-4 text-xs text-wa-teal font-semibold hover:underline"
                                >
                                    More Languages...
                                </button>
                            </div>
                        )}

                        {status === 'dialing' && !readyToCall && (
                            <button
                                onClick={handleStartDialing}
                                className="mt-8 bg-green-500 hover:bg-green-600 text-white px-10 py-4 rounded-full font-bold shadow-xl flex items-center gap-2 mx-auto animate-bounce"
                            >
                                <Phone size={20} /> START CALL NOW
                            </button>
                        )}

                        {(status === 'ringing' || (status === 'dialing' && !readyToCall)) && (
                            <div className="mt-8 flex items-center justify-center gap-2">
                                <span className="text-[10px] text-gray-500 uppercase tracking-widest">You will speak in:</span>
                                <button
                                    onClick={() => { setLangMenuMode('speaking'); setShowLangMenu(true); }}
                                    className="bg-gray-800 px-3 py-1.5 rounded-lg text-blue-400 text-xs font-bold border border-gray-700"
                                >
                                    {languages.find(l => l.code === speakingLang)?.name || 'English'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Header Info */}
                <div className="absolute top-8 left-0 right-0 flex flex-col items-center z-30 pointer-events-none">
                    <h2 className="text-white text-2xl font-bold drop-shadow-lg">{contactName}</h2>
                    <div className="flex gap-2 mt-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${status === 'connected' ? 'bg-green-500 text-white' : 'bg-gray-600 text-gray-300'}`}>
                            {status}
                        </span>
                        {status === 'connected' && (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${isSTTActive ? 'bg-blue-500 text-white' : 'bg-red-500 text-white animate-pulse'}`}>
                                {isSTTActive ? 'Ready to Translate' : 'Mic Off / Stopped'}
                            </span>
                        )}
                    </div>
                    {status === 'connected' && !isSTTActive && micEnabled && (
                        <button
                            onClick={() => {
                                console.log("[UI] Manual STT Start Triggered");
                                startRecognition();
                            }}
                            className="mt-4 pointer-events-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg animate-bounce flex items-center gap-2"
                        >
                            <Mic size={16} /> CLICK TO START MICROPHONE
                        </button>
                    )}
                </div>

                {/* Indicators & Subtitles */}
                <div className="absolute inset-x-0 bottom-32 flex flex-col items-center gap-4 z-20 pointer-events-none">
                    {isSTTActive && (
                        <div className="flex items-center gap-2 bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                            <Activity size={12} />
                            MIC ACTIVE
                        </div>
                    )}
                    {lastSubtitle && (
                        <div className="bg-black/60 backdrop-blur-md px-6 py-2 rounded-full text-white text-lg max-w-[80%] text-center border border-white/10">
                            {lastSubtitle}
                        </div>
                    )}
                </div>

                {/* Local PIP */}
                <div className={`absolute top-4 right-4 w-32 h-44 bg-black rounded-xl overflow-hidden shadow-2xl transition-all ${callType === 'video' ? 'opacity-100' : 'opacity-0'}`}>
                    <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover mirror-mode" />
                </div>

                {/* Audio Lock Notification */}
                {audioLocked && (
                    <div className="absolute top-1/4 z-50">
                        <button onClick={handleUnlockAudio} className="bg-yellow-500 text-black px-8 py-4 rounded-full font-bold shadow-2xl animate-bounce flex items-center gap-2">
                            <Volume2 /> ENABLE AUDIO FOR TRANSLATION
                        </button>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="bg-gray-900 border-t border-gray-800 p-8">
                <div className="max-w-md mx-auto flex justify-around">
                    {status === 'ringing' ? (
                        <>
                            <button onClick={handleHangup} className="p-5 bg-red-600 rounded-full text-white"><PhoneOff size={32} /></button>
                            <button onClick={handleAccept} className="p-5 bg-green-600 rounded-full text-white animate-bounce"><Phone size={32} /></button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => setMicEnabled(!micEnabled)} className={`p-4 rounded-full ${micEnabled ? 'bg-gray-800 text-white' : 'bg-red-500 text-white'}`}>
                                {micEnabled ? <Mic size={24} /> : <MicOff size={24} />}
                            </button>
                            <button onClick={handleHangup} className="p-4 bg-red-600 rounded-full text-white"><PhoneOff size={24} /></button>
                            {/* Lang Button */}
                            <div className="relative">
                                <button onClick={() => setShowLangMenu(!showLangMenu)} className="p-4 bg-gray-800 rounded-full text-white relative">
                                    <Globe size={24} />
                                    <div className="absolute -top-1 -right-1 flex gap-1">
                                        <span className="bg-blue-600 text-[8px] px-1 rounded">{speakingLang.split('-')[0]}</span>
                                        <span className="bg-green-600 text-[8px] px-1 rounded">{preferredLang.split('-')[0]}</span>
                                    </div>
                                </button>
                                {showLangMenu && (
                                    <div className="absolute bottom-full mb-4 -left-16 bg-gray-800 w-56 rounded-xl border border-gray-700 shadow-2xl overflow-hidden z-[100]">
                                        <div className="flex bg-gray-900">
                                            <button onClick={() => setLangMenuMode('speaking')} className={`flex-1 p-2 text-[10px] font-bold ${langMenuMode === 'speaking' ? 'text-blue-400' : 'text-gray-500'}`}>SPEAK</button>
                                            <button onClick={() => setLangMenuMode('listening')} className={`flex-1 p-2 text-[10px] font-bold ${langMenuMode === 'listening' ? 'text-green-400' : 'text-gray-500'}`}>LISTEN</button>
                                        </div>
                                        <div className="max-h-60 overflow-y-auto">
                                            {languages.map(l => (
                                                <button key={l.code} onClick={() => {
                                                    if (langMenuMode === 'listening') setPreferredLang(l.code);
                                                    else setSpeakingLang(l.code);
                                                    setShowLangMenu(false);
                                                }} className="w-full text-left p-3 text-sm text-gray-300 hover:bg-gray-700 flex justify-between">
                                                    <span>{l.name}</span>
                                                    <span className="opacity-40">{l.code.split('-')[0]}</span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CallOverlay;
