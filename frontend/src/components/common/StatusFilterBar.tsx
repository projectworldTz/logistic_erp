import { Chip, Stack } from '@mui/material';

export interface StatusFilterOption {
  value: string;
  label: string;
  count: number;
}

interface StatusFilterBarProps {
  options: StatusFilterOption[];
  value: string;
  onChange: (value: string) => void;
}

/** Clickable status chips with counts — one click narrows a list to a single status. */
export function StatusFilterBar({ options, value, onChange }: StatusFilterBarProps) {
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" role="group" aria-label="Filter by status">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Chip
            key={option.value}
            label={`${option.label} · ${option.count}`}
            clickable
            onClick={() => onChange(option.value)}
            color={active ? 'primary' : 'default'}
            variant={active ? 'filled' : 'outlined'}
            aria-pressed={active}
            sx={{ fontWeight: 600, px: 0.5 }}
          />
        );
      })}
    </Stack>
  );
}
