import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface FormSectionProps {
  title: string;
  description?: string;
  /** One column on phones; `2` lays fields out side by side from the `sm` breakpoint up. */
  columns?: 1 | 2;
  children: ReactNode;
}

/** A labelled group of form fields inside a FormDialog. */
export function FormSection({ title, description, columns = 2, children }: FormSectionProps) {
  return (
    <Stack spacing={1.75}>
      <Box>
        <Typography fontWeight={650} fontSize="0.875rem">
          {title}
        </Typography>
        {description && (
          <Typography variant="caption" color="text.secondary">
            {description}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: columns === 2 ? 'repeat(2, minmax(0, 1fr))' : '1fr' } }}>
        {children}
      </Box>
    </Stack>
  );
}

/** Spans the full row of a two-column FormSection. */
export function FullWidth({ children }: { children: ReactNode }) {
  return <Box sx={{ gridColumn: { sm: '1 / -1' }, minWidth: 0 }}>{children}</Box>;
}