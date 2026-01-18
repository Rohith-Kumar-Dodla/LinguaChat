import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Mic } from 'lucide-react';

const MessageBubble = ({ message, isSender }) => {
    const formatTime = (isoString) => {
        try {
            const date = new Date(isoString);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
            return '';
        }
    };

    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef(null);

    const togglePlay = () => {
        if (audioRef.current) {
            if (isPlaying) {
                audioRef.current.pause();
            } else {
                audioRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const handleEnded = () => {
        setIsPlaying(false);
    };

    const audioUrl = isSender ? message.originalAudioUrl : message.translatedAudioUrl;
    const isVoice = message.type === 'voice';

    return (
        <div className={`flex w-full mb-1.5 ${isSender ? 'justify-end' : 'justify-start'}`}>
            <div
                className={`max-w-[85%] px-3 py-1.5 rounded-lg shadow-sm relative ${isSender
                    ? 'bg-wa-message-sent text-gray-800 rounded-tr-none'
                    : 'bg-wa-message-received text-gray-800 rounded-tl-none'
                    }`}
            >
                {isVoice ? (
                    <div className="flex items-center space-x-3 py-1 min-w-[200px]">
                        <button
                            onClick={togglePlay}
                            className={`p-2 rounded-full flex items-center justify-center ${isSender ? 'bg-wa-green-vibrant text-white' : 'bg-wa-teal text-white'
                                } shadow-md hover:scale-105 transition-transform`}
                        >
                            {isPlaying ? <Pause size={20} fill="white" /> : <Play size={20} fill="white" className="ml-0.5" />}
                        </button>
                        <div className="flex-1 flex flex-col justify-center">
                            {/* Visual placeholder for waveform/progress */}
                            <div className="h-1 bg-gray-300 rounded-full w-full relative overflow-hidden">
                                {isPlaying && (
                                    <div className="h-full bg-wa-teal absolute left-0 top-0 animate-progress-mock"></div>
                                )}
                            </div>
                            <div className="flex justify-between items-center mt-1">
                                <span className="text-[10px] text-gray-500 font-medium italic">
                                    {isSender ? `Original (${message.sourceLang})` : `Translated (${message.targetLang})`}
                                </span>
                                <Mic size={12} className={isSender ? 'text-green-600' : 'text-wa-teal'} />
                            </div>
                        </div>
                        <audio
                            ref={audioRef}
                            src={`http://localhost:5000${audioUrl}`}
                            onEnded={handleEnded}
                            className="hidden"
                        />
                    </div>
                ) : (
                    <p className="text-[14.5px] leading-relaxed mb-0.5 whitespace-pre-wrap break-words">
                        {isSender ? (message.originalText || message.text) : (message.translatedText || message.text)}
                    </p>
                )}
                <div className="flex justify-end items-center space-x-1 -mb-0.5">
                    <span className="text-[10px] text-gray-500 font-medium">
                        {formatTime(message.timestamp)}
                    </span>
                    {isSender && (
                        <svg viewBox="0 0 16 11" width="15" height="10" fill="none" xmlns="http://www.w3.org/2000/svg">
                            {/* Double tick logic */}
                            <path
                                d="M11.0001 1.49998L3.99998 8.49991L1 5.49991"
                                stroke={message.read ? "#34B7F1" : "#9ca3af"}
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            <path
                                d="M15.0001 1.49998L8.00001 8.49991L6.5 7"
                                stroke={message.read ? "#34B7F1" : "#9ca3af"}
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        </svg>
                    )}
                </div>
            </div>
        </div>
    );
};

export default MessageBubble;
