import {
  Box,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  type TableCellProps,
} from '@mui/material';
import type { ReactNode } from 'react';

export interface DataColumn {
  key: string;
  label: ReactNode;
  align?: TableCellProps['align'];
  /** Hide this column below the given breakpoint so wide tables stay usable on small screens. */
  hideBelow?: 'sm' | 'md' | 'lg';
  whiteSpace?: 'nowrap';
}

interface DataTableProps {
  columns: DataColumn[];
  /** Renders skeleton rows instead of the body. */
  loading?: boolean;
  /** When true (and not loading), `emptyState` replaces the body. */
  isEmpty?: boolean;
  emptyState?: ReactNode;
  /** Search and filter controls shown above the table. */
  toolbar?: ReactNode;
  /** Pagination or summary shown below the table. */
  footer?: ReactNode;
  /** Number of skeleton rows while loading. */
  skeletonRows?: number;
  children?: ReactNode;
}

const HEADER_SX = {
  '& th': {
    color: 'text.secondary',
    fontWeight: 600,
    fontSize: '0.75rem',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    bgcolor: 'background.default',
    whiteSpace: 'nowrap',
    py: 1.25,
  },
};

const BODY_SX = {
  '& td': { py: 1.25, fontSize: '0.875rem', borderColor: 'divider' },
  '& tbody tr': { transition: 'background-color 0.12s ease' },
  '& tbody tr:hover': { bgcolor: 'action.hover' },
  '& tbody tr:last-child td': { borderBottom: 0 },
};

function hideClass(hideBelow?: DataColumn['hideBelow']) {
  if (!hideBelow) return undefined;
  return { display: { xs: 'none', [hideBelow]: 'table-cell' } };
}

/**
 * The one list-table pattern: optional toolbar, a header row, loading skeletons,
 * an empty state, and a footer. Rows are passed as children so each page keeps its own cells.
 */
export function DataTable({ columns, loading = false, isEmpty = false, emptyState, toolbar, footer, skeletonRows = 5, children }: DataTableProps) {
  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      {toolbar && (
        <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>{toolbar}</Box>
      )}
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table size="medium" sx={BODY_SX}>
          <TableHead sx={HEADER_SX}>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.key} align={column.align} sx={{ ...hideClass(column.hideBelow) }}>
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: skeletonRows }).map((_, rowIndex) => (
                  <TableRow key={`skeleton-${rowIndex}`}>
                    {columns.map((column) => (
                      <TableCell key={column.key} align={column.align} sx={{ ...hideClass(column.hideBelow) }}>
                        <Skeleton variant="text" width={column.align === 'right' ? 60 : '80%'} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : children}
          </TableBody>
        </Table>
      </TableContainer>
      {!loading && isEmpty && emptyState && (
        <Box sx={{ borderTop: 1, borderColor: 'divider' }}>{emptyState}</Box>
      )}
      {footer && (
        <Stack direction="row" justifyContent="flex-end" sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: 'divider' }}>
          {footer}
        </Stack>
      )}
    </Paper>
  );
}