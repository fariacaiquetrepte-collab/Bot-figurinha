const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const sharp = require('sharp');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('sessao');
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: true
  });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'open') console.log('BOT ONLINE!');
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    try {
      const msg = messages[0];
      if (!msg.message || msg.key.fromMe) return;

      const texto = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
      const temImagem = msg.message.imageMessage || msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;

      if (texto.trim() === '!s' && temImagem) {
        let buffer;
        if (msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage) {
          const citado = msg.message.extendedTextMessage.contextInfo;
          const quoted = {
            key: { ...msg.key, id: citado.stanzaId, remoteJid: msg.key.remoteJid },
            message: { imageMessage: citado.quotedMessage.imageMessage }
          };
          buffer = await downloadMediaMessage(quoted, 'buffer', {}, { logger: pino({ level: 'silent' }) });
        } else {
          buffer = await downloadMediaMessage(msg, 'buffer');
        }

        const sticker = await sharp(buffer).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
        await sock.sendMessage(msg.key.remoteJid, { sticker: sticker }, { quoted: msg });
      }
    } catch (e) { console.log(e); }
  });
}
start();
