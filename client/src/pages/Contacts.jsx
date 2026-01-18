import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, LogOut, MessageSquare } from 'lucide-react';
import { initiateSocketConnection, subscribeToUnread, disconnectSocket } from '../services/socket';

const Contacts = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [unreadCount, setUnreadCount] = useState(0);

    const contactName = user?.name === 'Rohith' ? 'Raja' : 'Rohith';

    useEffect(() => {
        if (!user) return;

        const fetchUnread = async () => {
            try {
                const response = await fetch(`http://localhost:5000/api/unread/${user.name}`);
                const data = await response.json();
                setUnreadCount(data[contactName] || 0);
            } catch (err) {
                console.error('Error fetching unread count:', err);
            }
        };

        fetchUnread();

        initiateSocketConnection(user.name);

        subscribeToUnread((err, data) => {
            if (err) return;
            if (data.from === contactName) {
                setUnreadCount(data.count);
            }
        });

        return () => disconnectSocket();
    }, [user, contactName]);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const openChat = () => {
        navigate('/chat');
    };

    return (
        <div className="flex flex-col h-screen bg-white max-w-2xl mx-auto border-x border-gray-200">
            {/* Header */}
            <div className="bg-[#f0f2f5] p-4 flex justify-between items-center border-b border-gray-300">
                <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                        <User className="text-gray-600 w-6 h-6" />
                    </div>
                    <span className="font-semibold text-gray-800">{user?.name}</span>
                </div>
                <div className="flex items-center space-x-4">
                    <MessageSquare className="text-gray-600 w-6 h-6 cursor-pointer" />
                    <LogOut
                        className="text-gray-600 w-6 h-6 cursor-pointer hover:text-red-500"
                        onClick={handleLogout}
                    />
                </div>
            </div>

            {/* Search Bar Placeholder */}
            <div className="p-3 bg-white border-b border-gray-100">
                <div className="bg-[#f0f2f5] rounded-lg px-4 py-2 flex items-center">
                    <input
                        type="text"
                        placeholder="Search or start new chat"
                        className="bg-transparent border-none outline-none w-full text-sm"
                    />
                </div>
            </div>

            {/* Contacts List */}
            <div className="flex-1 overflow-y-auto">
                <div
                    onClick={openChat}
                    className="flex items-center p-4 hover:bg-[#f5f6f6] cursor-pointer transition-colors border-b border-gray-100"
                >
                    <div className="w-12 h-12 bg-wa-teal rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold text-xl shadow-sm">
                        {contactName.charAt(0)}
                    </div>
                    <div className="ml-4 flex-1">
                        <div className="flex justify-between items-center">
                            <h3 className="font-semibold text-gray-900">{contactName}</h3>
                            <span className="text-xs text-gray-500 font-medium">12:45 PM</span>
                        </div>
                        <div className="flex justify-between items-center mt-0.5">
                            <p className="text-sm text-gray-500 truncate">Tap to start chatting</p>
                            {unreadCount > 0 && (
                                <div className="bg-wa-green text-white text-[11px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-sm">
                                    {unreadCount}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Contacts;
