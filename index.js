const http = require('http');
http.createServer((req, res) => { res.end('Bot online!'); }).listen(process.env.PORT || 3000, '0.0.0.0')
const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const sharp = require('sharp');
const pino = require('pino');

async function start() {
    const { state, saveCreds } = await useMultiFileAuthState('sessao');
    const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: true });

    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (u) => {
        if (u.connection === 'close') start();
        if (u.connection === 'open') console.log('BOT ONLINE!');
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;
        const texto = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const temImagem = msg.message.imageMessage || msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
        if (texto.toLowerCase().trim() === '!s' && temImagem) {
            try {
                let buffer;
                if (msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage) {
                    const quoted = msg.message.extendedTextMessage.contextInfo;
                    buffer = await sock.downloadMediaMessage({ key: { ...msg.key, id: quoted.stanzaId, remoteJid: msg.key.remoteJid }, 'buffer', {}, { message: { imageMessage: quoted.quotedMessage.imageMessage } });
                } else {
                    buffer = await sock.downloadMediaMessage(msg, 'buffer');
                }
                const webp = await sharp(buffer).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
                await sock.sendMessage(msg.key.remoteJid, { sticker: webp }, { quoted: msg });
            } catch (e) { console.log(e); }
        }
    });
}
start();
