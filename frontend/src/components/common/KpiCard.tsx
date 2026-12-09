import { Box, Card, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface KpiCardProps {
  label: string;
  value?: string | number;
  icon: ReactNode;
  /** Short context line under the value, e.g. "of 42 shipments". Only pass real figures. */
  hint?: string;
  /** Tints the icon tile. Defaults to the primary accent. */
  color?: string;
  loading?: boolean;
}

/** A single headline metric: label, prominent value, small icon, optional context line. */
export function KpiCard({ label, value, icon, hint, color = '#2563eb', loading = false }: KpiCardProps) {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
          <Stack spacing={0.75} sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary" fontWeight={500} noWrap>
              {label}
            </Typography>
            {loading || value === undefined ? (
              <Skeleton variant="text" width={96} sx={{ fontSize: '1.5rem' }} />
            ) : (
              <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums' }}>
                {value}
              </Typography>
            )}
            {hint && (
              <Typography variant="caption" color="text.secondary" noWrap>
                {hint}
              </Typography>
            )}
          </Stack>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              color,
              bgcolor: `${color}1a`,
            }}
          >
            {icon}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}