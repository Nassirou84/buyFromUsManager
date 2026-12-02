import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KeywordsInput } from './KeywordsInput';

vi.mock('@/locales/use-locales', () => ({
  default: () => ({ t: (key: string, opts?: { keyword?: string }) => (opts?.keyword ? `${key}:${opts.keyword}` : key) }),
}));

const Harness: React.FC<{ initial?: string[]; onChange?: (k: string[]) => void }> = ({ initial = [], onChange }) => {
  const [keywords, setKeywords] = useState(initial);
  return (
    <KeywordsInput
      label="keywords"
      keywords={keywords}
      onChange={(next) => {
        setKeywords(next);
        onChange?.(next);
      }}
    />
  );
};

describe('KeywordsInput', () => {
  it('adds a keyword on Enter or comma, and what is left when leaving the field', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByLabelText('keywords');

    fireEvent.change(input, { target: { value: 'Mini PC' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: 'Server' } });
    fireEvent.keyDown(input, { key: ',' });
    fireEvent.change(input, { target: { value: 'Office PC' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(['Mini PC', 'Server', 'Office PC']);
    expect(input).toHaveValue('');
  });

  it('removes a keyword with its button, and the last one with Backspace', () => {
    const onChange = vi.fn();
    render(<Harness initial={['Mini PC', 'Server', 'Office PC']} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'remove_keyword:Server' }));
    expect(onChange).toHaveBeenLastCalledWith(['Mini PC', 'Office PC']);

    fireEvent.keyDown(screen.getByLabelText('keywords'), { key: 'Backspace' });
    expect(onChange).toHaveBeenLastCalledWith(['Mini PC']);
  });
});
