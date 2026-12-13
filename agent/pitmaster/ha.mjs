/* Alleen-lezende Home Assistant-client over WebSocket. De sessie staat als gebruikersdocument in HA en is
   niet via REST te lezen. Er kunnen uitsluitend de onderstaande leescommando's worden verstuurd. */
export const SESSION_KEY = 'bbq_planner_session_v1';
const allowed = command => command.type === 'get_states'
  || (command.type === 'frontend/get_user_data' && command.key === SESSION_KEY);

export function createReader({url, token, WebSocketImpl = globalThis.WebSocket, timeoutMs = 15000}) {
  if (!token) throw Error('Geen Home Assistant-token');
  const target = new URL(url);
  if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) throw Error('Ongeldige Home Assistant-URL');
  const endpoint = (target.protocol === 'https:' ? 'wss://' : 'ws://') + target.host + '/api/websocket';

  /* Eén verbinding per aanroep: geen blijvende sessie en geen abonnementen. */
  async function read(commands) {
    for (const command of commands) if (!allowed(command)) throw Error('Commando niet toegestaan: ' + command.type);
    if (!WebSocketImpl) throw Error('WebSocket ontbreekt: gebruik Node 22 of nieuwer');
    return new Promise((resolve, reject) => {
      const socket = new WebSocketImpl(endpoint);
      const results = new Array(commands.length);
      let open = commands.length, done = false;
      const finish = (error, value) => {
        if (done) return;
        done = true; clearTimeout(timer);
        try { socket.close(); } catch {}
        error ? reject(error) : resolve(value);
      };
      const timer = setTimeout(() => finish(Error('Home Assistant antwoordt niet')), timeoutMs);
      socket.onerror = () => finish(Error('Geen verbinding met Home Assistant'));
      socket.onclose = () => finish(Error('Verbinding met Home Assistant verbroken'));
      socket.onmessage = event => {
        let message;
        try { message = JSON.parse(event.data); } catch { return finish(Error('Onleesbaar antwoord')); }
        if (message.type === 'auth_required') socket.send(JSON.stringify({type: 'auth', access_token: token}));
        else if (message.type === 'auth_invalid') finish(Error('Token geweigerd door Home Assistant'));
        else if (message.type === 'auth_ok') commands.forEach((command, i) => socket.send(JSON.stringify({id: i + 1, ...command})));
        else if (message.type === 'result') {
          if (!message.success) return finish(Error('Home Assistant weigert een leesverzoek'));
          results[message.id - 1] = message.result;
          if (--open === 0) finish(null, results);
        }
      };
    });
  }
  return {
    async session() { return (await read([{type: 'frontend/get_user_data', key: SESSION_KEY}]))[0]?.value ?? null; },
    async states(ids) {
      const wanted = new Set(ids);
      const [all] = await read([{type: 'get_states'}]);
      return Object.fromEntries(all.filter(s => wanted.has(s.entity_id)).map(s => [s.entity_id, s]));
    }
  };
}
