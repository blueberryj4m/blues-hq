// Stand-in for jsr:@negrel/webpush in t/live.mjs: records what would have been sent.
export const PUSHED = [];
export const generateVapidKeys = async () => ({});
export const exportVapidKeys = async () => ({ publicKey: {}, privateKey: {} });
export const importVapidKeys = async () => ({});
export const exportApplicationServerKey = async () => 'BTEST';
export class ApplicationServer {
  static async new() { return new ApplicationServer(); }
  subscribe(sub) { return { pushTextMessage: async (text) => { PUSHED.push({ endpoint: sub.endpoint, msg: JSON.parse(text) }); } }; }
}
