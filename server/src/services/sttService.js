const transcribeAudio = async (audioBuffer) => {
    console.warn("STT Service (Whisper) is DISABLED in Demo Mode.");
    return "";
};

module.exports = { transcribeAudio };
