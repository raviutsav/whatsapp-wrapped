import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '@/App';

describe('App Phase 1 Foundation', () => {
  it('renders the WhatsApp Wrapped shell and landing placeholder', () => {
    render(<App />);

    expect(screen.getByText('WhatsApp Wrapped')).toBeInTheDocument();
    expect(screen.getByText(/100% Local & Private/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Your WhatsApp year/i })).toBeInTheDocument();
  });
});
