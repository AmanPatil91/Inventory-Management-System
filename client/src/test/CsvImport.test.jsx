import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CsvImportModal from '../shared/components/ui/CsvImportModal';
import api from '../shared/services/apiClient';

vi.mock('../shared/services/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('CsvImportModal', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders upload dropzone and template download button when open', () => {
    render(
      <CsvImportModal open module="categories" label="Categories" onClose={vi.fn()} onImported={vi.fn()} />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Import Categories \(CSV\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download Sample Template/i })).toBeInTheDocument();
    expect(screen.getByText(/Drag & drop a CSV file/i)).toBeInTheDocument();
  });

  it('previews an uploaded CSV and commits import on confirmation', async () => {
    const onImported = vi.fn();
    api.post
      .mockResolvedValueOnce({
        data: {
          data: {
            module: 'categories',
            totalRows: 1,
            validCount: 1,
            failedCount: 0,
            documentsToCreate: 1,
            previewRows: [{ rowNumber: 2, name: 'Electronics' }],
            errors: [],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            module: 'categories',
            totalRows: 1,
            successCount: 1,
            failedCount: 0,
            documentsCreated: 1,
            status: 'completed',
          },
        },
      });

    render(
      <CsvImportModal open module="categories" label="Categories" onClose={vi.fn()} onImported={onImported} />
    );

    const fileInput = document.querySelector('input[type="file"]');
    const file = new File(['name\nElectronics'], 'categories.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/imports/categories/preview',
        expect.objectContaining({ filename: 'categories.csv' })
      );
    });

    const confirmBtn = await screen.findByRole('button', { name: /Confirm Import/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/imports/categories/commit',
        expect.objectContaining({ filename: 'categories.csv' })
      );
      expect(onImported).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText(/Import Complete \(completed\)/i)).toBeInTheDocument();
  });

  it('calls onClose when Close button is clicked', () => {
    const onClose = vi.fn();
    render(
      <CsvImportModal open module="suppliers" label="Suppliers" onClose={onClose} onImported={vi.fn()} />
    );

    fireEvent.click(screen.getByRole('button', { name: /Close import modal/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
