export function openConnection(url, room, name, handlers) {
  const ws = new WebSocket(url);

  const send = (msg) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };

  ws.addEventListener('open', () => send({ t: 'join', room, name }));
  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    handlers.onMessage(msg);
  });
  ws.addEventListener('error', () => handlers.onError());
  ws.addEventListener('close', () => handlers.onClose());

  return {
    send,
    close: () => ws.close(),
  };
}
