import { useEffect, useMemo, useState } from 'react';
import { useAppTheme } from '@/theme/AppTheme';

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const today = new Date();
  const parse = (input: string) => {
    const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
    return parsed ? { year: Number(parsed[1]), month: Number(parsed[2]), day: Number(parsed[3]) } : { year: 0, month: 0, day: 0 };
  };
  const [draft, setDraft] = useState(() => parse(value));
  useEffect(() => setDraft(parse(value)), [value]);
  const years = useMemo(() => Array.from({ length: 126 }, (_, index) => today.getFullYear() - index), [today]);
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const daysInMonth = draft.year && draft.month ? new Date(draft.year, draft.month, 0).getDate() : 31;
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);
  function update(part: 'year' | 'month' | 'day', raw: string) {
    const nextDraft = { ...draft, [part]: Number(raw) || 0 };
    if (nextDraft.year && nextDraft.month) nextDraft.day = Math.min(nextDraft.day || 1, new Date(nextDraft.year, nextDraft.month, 0).getDate());
    setDraft(nextDraft);
    if (!nextDraft.year || !nextDraft.month || !nextDraft.day) return;
    const next = new Date(nextDraft.year, nextDraft.month - 1, nextDraft.day);
    if (next > today) return;
    onChange(`${nextDraft.year}-${String(nextDraft.month).padStart(2, '0')}-${String(nextDraft.day).padStart(2, '0')}`);
  }
  function isFuture(part: 'year' | 'month' | 'day', raw: number) {
    const candidate = { ...draft, [part]: raw };
    if (!candidate.year || !candidate.month || !candidate.day) return false;
    const day = Math.min(candidate.day, new Date(candidate.year, candidate.month, 0).getDate());
    return new Date(candidate.year, candidate.month - 1, day) > today;
  }
  return (
    <div style={{ display: 'flex', gap: 8, width: '100%' }}>
      {([['Month', months, draft.month, 'month'], ['Day', days, draft.day, 'day'], ['Year', years, draft.year, 'year']] as const).map(([label, options, selected, part]) => (
        <label key={label} style={{ flex: 1, color: colors.mutedText, fontSize: 11 }}>
          {label}
          <select aria-label={label} value={selected || ''} onChange={event => update(part, event.target.value)} style={{ display: 'block', width: '100%', minHeight: 52, marginTop: 4, padding: '0 8px', borderRadius: 12, border: `1px solid ${colors.border}`, background: colors.input, color: colors.text, fontSize: 16, boxSizing: 'border-box' }}>
            <option value="">{label}</option>
            {options.map(option => <option key={option} value={option} disabled={isFuture(part, option)}>{label === 'Month' ? new Date(2020, option - 1, 1).toLocaleString('en-US', { month: 'short' }) : option}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
