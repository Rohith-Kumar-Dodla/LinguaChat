
let audioContext;

export async function initAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === "suspended") {
        try {
            await audioContext.resume();
            console.log("AudioContext resumed");
        } catch (e) {
            console.error("Failed to resume AudioContext", e);
        }
    }
    return audioContext;
}

export async function playTranslatedAudio(audioSource) {
    await initAudioContext();

    let audioBlob = audioSource;

    // If input is a URL string, fetch it as a blob first
    // If it is a base64 string (starts with data:audio or looks like base64), create blob
    if (typeof audioSource === 'string') {
        if (audioSource.startsWith('data:audio') || !audioSource.startsWith('http')) {
            // Assume Base64 if not http (or explicit data URI)
            // google-tts-api returns raw base64 usually, so we might need to prefix
            const base64Prefix = 'data:audio/mp3;base64,';
            const base64Data = audioSource.startsWith('data:') ? audioSource : base64Prefix + audioSource;

            try {
                const res = await fetch(base64Data);
                audioBlob = await res.blob();
            } catch (err) {
                console.error("Error creating blob from base64:", err);
                return;
            }
        } else {
            // Normal URL
            try {
                const response = await fetch(audioSource);
                audioBlob = await response.blob();
            } catch (err) {
                console.error("Error fetching audio blob from URL:", err);
                return;
            }
        }
    }

    const audio = new Audio();
    const objectUrl = URL.createObjectURL(audioBlob);
    audio.src = objectUrl;
    audio.muted = false;
    audio.volume = 1;

    return new Promise((resolve, reject) => {
        audio.onloadeddata = async () => {
            try {
                await audio.play();
                console.log("Translated audio playing");

                // Debugging Safeguards
                console.log("AudioContext:", audioContext?.state);
                console.log("Audio paused:", audio.paused);
                console.log("Audio muted:", audio.muted);
                console.log("Audio volume:", audio.volume);

                resolve(audio);
            } catch (err) {
                console.error("Audio play blocked:", err);
                reject(err);
            }
        };

        audio.onerror = (e) => {
            console.error("Audio load error:", e);
            reject(e);
            URL.revokeObjectURL(objectUrl);
        };

        audio.onended = () => {
            console.log("Audio playback ended");
            URL.revokeObjectURL(objectUrl);
        };
    });
}

export function getAudioContext() {
    return audioContext;
}
