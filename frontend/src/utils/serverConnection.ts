export type ServerConnection = {
  address: string;
  javaPort: number;
  bedrockPort: number;
};

export const defaultServerConnection = (): ServerConnection => ({
  address: process.env.REACT_APP_SERVER_IP || window.location.hostname,
  javaPort: 25565,
  bedrockPort: Number(process.env.REACT_APP_SERVER_PORT) || 19132,
});

export function javaServerAddress({ address, javaPort }: ServerConnection) {
  const host = address.includes(':') ? `[${address}]` : address;
  return `${host}:${javaPort}`;
}

export function bedrockJoinUrl({ address, bedrockPort }: ServerConnection) {
  return `minecraft://connect?${new URLSearchParams({
    serverUrl: address,
    serverPort: String(bedrockPort),
  })}`;
}
