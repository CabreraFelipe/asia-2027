import {
  createNativeCipher, createNativeDecipher, NativeCryptoError,
  NATIVE_ARCHIVE_MAX, NATIVE_FRAME_COUNT_MAX, NATIVE_FRAME_MAX, NATIVE_HEADER_BYTES,
} from "./native-backup-crypto";

// The METELE01 file contains its header, then uint32 BE length + encrypted frame.
// The length excludes its own four bytes and includes frame kind and 16-byte GCM tag.
const PREFIX_BYTES = 4;
const FRAME_OVERHEAD = 17;
export const NATIVE_FILE_MAX = NATIVE_HEADER_BYTES + NATIVE_ARCHIVE_MAX +
  (NATIVE_FRAME_COUNT_MAX + 1) * (PREFIX_BYTES + FRAME_OVERHEAD);
const invalid = () => new NativeCryptoError("El respaldo está dañado, incompleto o la frase no coincide.");

function pack(frame: Uint8Array<ArrayBuffer>) {
  const result = new Uint8Array(PREFIX_BYTES + frame.length);
  new DataView(result.buffer).setUint32(0, frame.length);
  result.set(frame, PREFIX_BYTES);
  return result;
}

// A consumer must publish the output only after exhausting this generator successfully.
// No unencrypted bytes are yielded. The consumer controls storage and memory use.
export async function* encodeNativeArchive(
  chunks: AsyncIterable<Uint8Array<ArrayBuffer>> | Iterable<Uint8Array<ArrayBuffer>>, phrase: string,
) {
  const writer = await createNativeCipher(phrase);
  yield writer.header;
  for await (const chunk of chunks) yield pack(await writer.write(chunk));
  yield pack(await writer.finish());
}

async function readExact(file: Blob, offset: number, length: number) {
  if (offset < 0 || length < 0 || offset + length > file.size) throw invalid();
  const bytes = new Uint8Array(await file.slice(offset, offset + length).arrayBuffer());
  if (bytes.length !== length) throw invalid();
  return bytes;
}

// Decrypted chunks are provisional until this function resolves. Callers MUST NOT
// restore data, expose partial output or commit anything from consume before then.
// This reader validates framing, sizes, sequence, authentication and exact EOF;
// it does not validate the semantic content of the records inside.
export async function readNativeArchive(
  file: Blob, phrase: string, consume: (chunk: Uint8Array<ArrayBuffer>) => Promise<void>,
) {
  if (file.size < NATIVE_HEADER_BYTES + PREFIX_BYTES + FRAME_OVERHEAD || file.size > NATIVE_FILE_MAX) throw invalid();
  const reader = await createNativeDecipher(await readExact(file, 0, NATIVE_HEADER_BYTES), phrase);
  let offset = NATIVE_HEADER_BYTES, count = 0, totalBytes = 0;
  while (offset < file.size) {
    const prefix = await readExact(file, offset, PREFIX_BYTES);
    const length = new DataView(prefix.buffer).getUint32(0);
    offset += PREFIX_BYTES;
    // Check untrusted lengths before reading or allocating the corresponding buffer.
    if (length < FRAME_OVERHEAD || length > NATIVE_FRAME_MAX + FRAME_OVERHEAD ||
        count > NATIVE_FRAME_COUNT_MAX || offset + length > file.size) throw invalid();
    const frame = await readExact(file, offset, length);
    offset += length;
    const data = await reader.read(frame);
    if (data === null) {
      if (offset !== file.size) throw invalid();
      reader.assertComplete();
      return { chunks: count, totalBytes };
    }
    count++;
    totalBytes += data.length;
    if (count > NATIVE_FRAME_COUNT_MAX || totalBytes > NATIVE_ARCHIVE_MAX) throw invalid();
    await consume(data);
  }
  throw invalid();
}
