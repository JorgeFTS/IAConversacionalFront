/**
 * El VAD (detector de actividad de voz) entrega el audio capturado como un
 * Float32Array de muestras PCM a 16kHz mono. El backend (faster-whisper) espera
 * un archivo de audio real (wav, mp3, etc.), así que lo empaquetamos como WAV.
 */
export function float32ArrayAWav(muestras: Float32Array, sampleRate = 16000): Blob {
    const bufferInt16 = new Int16Array(muestras.length);
    for (let i = 0; i < muestras.length; i++) {
        const s = Math.max(-1, Math.min(1, muestras[i]));
        bufferInt16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    const bytesPorMuestra = 2; // 16 bits
    const bloqueAlineado = bytesPorMuestra;
    const byteRate = sampleRate * bloqueAlineado;
    const dataSize = bufferInt16.length * bytesPorMuestra;

    const buffer = new ArrayBuffer(44 + dataSize);
    const vista = new DataView(buffer);

    const escribirTexto = (offset: number, texto: string) => {
        for (let i = 0; i < texto.length; i++) {
            vista.setUint8(offset + i, texto.charCodeAt(i));
        }
    };

    escribirTexto(0, 'RIFF');
    vista.setUint32(4, 36 + dataSize, true);
    escribirTexto(8, 'WAVE');
    escribirTexto(12, 'fmt ');
    vista.setUint32(16, 16, true); // tamaño del bloque fmt
    vista.setUint16(20, 1, true); // PCM
    vista.setUint16(22, 1, true); // canales (mono)
    vista.setUint32(24, sampleRate, true);
    vista.setUint32(28, byteRate, true);
    vista.setUint16(32, bloqueAlineado, true);
    vista.setUint16(34, 16, true); // bits por muestra
    escribirTexto(36, 'data');
    vista.setUint32(40, dataSize, true);

    let offset = 44;
    for (let i = 0; i < bufferInt16.length; i++, offset += 2) {
        vista.setInt16(offset, bufferInt16[i], true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
}