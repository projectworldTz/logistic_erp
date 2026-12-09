import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography, type DialogProps } from '@mui/material';
import type { FormEvent, ReactNode } from 'react';

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  cancelLabel: string;
  submitting?: boolean;
  maxWidth?: DialogProps['maxWidth'];
  children: ReactNode;
}

/**
 * A create/edit dialog with a consistent header, scrollable body, and a footer
 * action bar. The whole dialog is one form, so Enter submits it.
 */
export function FormDialog({ open, onClose, title, description, onSubmit, submitLabel, cancelLabel, submitting = false, maxWidth = 'md', children }: FormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={maxWidth}
      slotProps={{ paper: { component: 'form', onSubmit, noValidate: true, sx: { backgroundImage: 'none' } } as object }}
    >
      <DialogTitle sx={{ pb: description ? 0.5 : 2 }}>
        <Typography fontWeight={700} fontSize="1.0625rem">
          {title}
        </Typography>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
            {description}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent dividers sx={{ py: 2.5 }}>
        <Stack spacing={3}>{children}</Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Box sx={{ flexGrow: 1 }} />
        <Button color="inherit" onClick={onClose} disabled={submitting}>
          {cancelLabel}
        </Button>
        <Button type="submit" variant="contained" disabled={submitting}>
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}