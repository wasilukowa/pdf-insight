/**
 * Czyta strumień NDJSON (jedna linia = jeden obiekt JSON) i oddaje kolejne obiekty,
 * gdy tylko dotrą – dzięki temu postęp długiej analizy widać na bieżąco.
 * Błędny JSON rzuca SyntaxError; przerwane połączenie – błąd odczytu strumienia.
 */
export async function* readNdjson(stream: ReadableStream<Uint8Array>): AsyncGenerator<unknown> {
  const reader = stream.getReader();
  // stream: true – znak UTF-8 (np. „ż”) może być rozcięty między dwa kawałki danych z sieci.
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (line !== "") {
          const parsed: unknown = JSON.parse(line);
          yield parsed;
        }
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim() !== "") {
      const parsed: unknown = JSON.parse(buffer);
      yield parsed;
    }
  } finally {
    // Gdy czytający skończy wcześniej (np. dostał wynik), zamykamy połączenie.
    await reader.cancel().catch(() => undefined);
  }
}
