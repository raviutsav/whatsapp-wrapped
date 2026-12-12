import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import androidStandard from './fixtures/android-standard.txt?raw';
import iosStandard from './fixtures/ios-standard.txt?raw';

function createTxtFile(name: string, content: string, type = 'text/plain'): File {
  const file = new File([content], name, { type });
  if (typeof file.text !== 'function') {
    Object.defineProperty(file, 'text', {
      value: async () => content,
    });
  }
  return file;
}

describe('Phase 5 Upload & Configuration Flow', () => {
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('completes the full flow for an Android export with zero network calls', async () => {
    render(<App />);

    // 1. Landing -> Upload
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    // 2. Upload Android TXT
    const input = screen.getByLabelText(/Upload WhatsApp chat TXT or ZIP file/i);
    fireEvent.change(input, {
      target: { files: [createTxtFile('WhatsApp Chat with Alice.txt', androidStandard)] },
    });

    // 3. Configuration screen
    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    expect(screen.getByText('Platform: ANDROID')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Alice' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Bob' })).toBeInTheDocument();

    // Select Bob
    fireEvent.click(screen.getByRole('radio', { name: 'Bob' }));

    // 4. Generate Wrapped
    fireEvent.click(screen.getByRole('button', { name: /Generate Wrapped/i }));

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /WhatsApp Wrapped Story/i })).toBeInTheDocument();
    });

    expect(screen.getByText(/Your Year in Messages/i)).toBeInTheDocument();
    expect(screen.getByText(/total words exchanged/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('completes the full flow for an iOS export via drag-and-drop', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    const dropzone = screen.getByTestId('dropzone');
    const iosFile = createTxtFile('_chat.txt', iosStandard);

    fireEvent.drop(dropzone, {
      dataTransfer: { files: [iosFile] },
    });

    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    expect(screen.getByText('Platform: IOS')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Wrapped/i }));

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /WhatsApp Wrapped Story/i })).toBeInTheDocument();
    });

    expect(screen.getByText(/Your Year in Messages/i)).toBeInTheDocument();
    expect(screen.getByText(/total words exchanged/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('defaults reporting start date to January 1, 2026 when available and restricts date bounds', async () => {
    const multiYearChat = [
      '01/06/2025, 10:00 - Alice: Message in 2025',
      '01/01/2026, 09:00 - Bob: Happy New Year 2026!',
      '15/08/2026, 18:30 - Alice: Mid 2026 check-in',
    ].join('\n');

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    const input = screen.getByLabelText(/Upload WhatsApp chat TXT or ZIP file/i);
    fireEvent.change(input, {
      target: { files: [createTxtFile('multi-year.txt', multiYearChat)] },
    });

    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    const startInput = screen.getByLabelText(/Reporting start date/i) as HTMLInputElement;
    const endInput = screen.getByLabelText(/Reporting end date/i) as HTMLInputElement;

    expect(startInput.value).toBe('2026-01-01');
    expect(endInput.value).toBe('2026-08-15');
    expect(startInput.min).toBe('2025-06-01');
    expect(startInput.max).toBe('2026-08-15');
  });

  it('extracts and parses an iOS .zip chat export locally with zero network calls', async () => {
    const zip = new JSZip();
    zip.file('_chat.txt', iosStandard);
    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    const zipFile = new File([zipBytes as BlobPart], 'WhatsApp Chat - Alice.zip', {
      type: 'application/zip',
    });
    if (typeof zipFile.arrayBuffer !== 'function') {
      Object.defineProperty(zipFile, 'arrayBuffer', {
        value: async () => zipBytes.buffer,
      });
    }

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    const dropzone = screen.getByTestId('dropzone');
    fireEvent.drop(dropzone, {
      dataTransfer: { files: [zipFile] },
    });

    await waitFor(() => {
      expect(screen.getByText('Conversation Ready')).toBeInTheDocument();
    });

    expect(screen.getByText('Platform: IOS')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows meaningful validation errors for unsupported file types and unparseable TXT files', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Upload WhatsApp Chat/i }));

    const dropzone = screen.getByTestId('dropzone');
    const pdfFile = new File(['dummy'], 'chat.pdf', { type: 'application/pdf' });
    fireEvent.drop(dropzone, {
      dataTransfer: { files: [pdfFile] },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file/i);

    const invalidTxt = createTxtFile('notes.txt', 'Just some random text without WhatsApp headers');
    const input = screen.getByLabelText(/Upload WhatsApp chat TXT or ZIP file/i);
    fireEvent.change(input, {
      target: { files: [invalidTxt] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /No valid WhatsApp messages were found/i,
      );
    });
  });
});
