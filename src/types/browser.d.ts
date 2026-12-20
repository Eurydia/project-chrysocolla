export {};

declare global {
  const browser: {
    runtime: {
      onMessage: {
        addListener(listener: (message: unknown) => unknown): void;
      };
      onStartup: {
        addListener(listener: () => void): void;
      };
      sendMessage(message: unknown): Promise<unknown>;
    };
    alarms: {
      create(name: string, info: { when: number }): Promise<void>;
      clear(name: string): Promise<boolean>;
      onAlarm: {
        addListener(listener: (alarm: { name: string }) => void): void;
      };
    };
    tabs: {
      query(query: Record<string, never>): Promise<Array<{ id?: number }>>;
      sendMessage(tabId: number, message: unknown): Promise<unknown>;
    };
  };
}
