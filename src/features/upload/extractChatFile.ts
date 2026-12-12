import JSZip from 'jszip';

export interface ExtractedChatFile {
  text: string;
  extractedFileName: string;
}

export async function extractChatTextFromFile(
  file: File,
): Promise<ExtractedChatFile> {
  const lowerName = file.name.toLowerCase();
  const isZip =
    lowerName.endsWith('.zip') ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed';

  if (!isZip) {
    return {
      text: await file.text(),
      extractedFileName: file.name,
    };
  }

  let zip: JSZip;
  try {
    const buffer =
      typeof file.arrayBuffer === 'function'
        ? await file.arrayBuffer()
        : await new Response(file).arrayBuffer();
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(
      `Could not open "${file.name}" as a valid ZIP archive. Please check the file and try again.`,
    );
  }

  const txtEntries = Object.values(zip.files).filter((entry) => {
    if (entry.dir) {
      return false;
    }
    const name = entry.name;
    if (name.startsWith('__MACOSX/') || name.includes('/._')) {
      return false;
    }
    return name.toLowerCase().endsWith('.txt');
  });

  if (txtEntries.length === 0) {
    throw new Error(
      `No .txt chat file was found inside "${file.name}". Please upload a WhatsApp chat export.`,
    );
  }

  // Prefer "_chat.txt" (standard iOS export), otherwise first .txt file
  const preferred =
    txtEntries.find((e) => e.name.toLowerCase().endsWith('_chat.txt')) ??
    txtEntries[0]!;

  const text = await preferred.async('string');
  const baseName = preferred.name.split('/').pop() ?? file.name;

  return {
    text,
    extractedFileName: baseName,
  };
}
