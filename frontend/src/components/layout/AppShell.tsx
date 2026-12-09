import {
  AppBar,
  Avatar,
  Box,
  Collapse,
  Divider,
  Drawer,
  IconButton,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import SecurityRoundedIcon from '@mui/icons-material/SecurityRounded';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { logout as apiLogout } from '../../api/endpoints/auth';
import { fetchCompany } from '../../api/endpoints/dashboard';
import { useAuthStore } from '../../hooks/useAuth';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette } from './CommandPalette';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';

export interface AppShellNavItem {
  label: string;
  path: string;
  enabled: boolean;
  icon?: ReactNode;
  description?: string;
}

export interface AppShellNavGroup {
  /** Omit for a top-level, ungrouped item (e.g. Dashboard) — rendered as a plain link. */
  label?: string;
  icon?: ReactNode;
  items: AppShellNavItem[];
}

interface AppShellProps {
  title: string;
  navGroups: AppShellNavGroup[];
  /** Route the logo/title and the first breadcrumb link to, e.g. "/app/dashboard". */
  homePath: string;
  /** Ctrl+K search — tenant-only (its nav list is tenant-specific), off by default for other shells. */
  showCommandPalette?: boolean;
  /** Notification bell — shown for tenant staff and portal customers, hidden for super admins. */
  showNotifications?: boolean;
  /** Fetch and display the tenant's own logo/name — off for the tenant-less platform shell. */
  showCompanyBranding?: boolean;
  children: ReactNode;
}

const SIDEBAR_WIDTH = 248;
const SIDEBAR_RAIL_WIDTH = 72;
const COLLAPSED_KEY = 'sidebar-collapsed';

// The sidebar is always dark navy, in both theme modes, so it reads as the app's anchor.
const SIDEBAR_BG = '#111827';
const SIDEBAR_BORDER = 'rgba(255,255,255,0.08)';
const SIDEBAR_TEXT = 'rgba(255,255,255,0.72)';
const SIDEBAR_TEXT_STRONG = '#ffffff';
const SIDEBAR_ACTIVE_BG = 'rgba(37,99,235,0.22)';
const SIDEBAR_HOVER_BG = 'rgba(255,255,255,0.06)';
const ACCENT = '#2563eb';

function isPathActive(pathname: string, itemPath: string): boolean {
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

function SidebarNav({
  navGroups,
  collapsed,
  onNavigate,
}: {
  navGroups: AppShellNavGroup[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();

  // Groups start collapsed; the group holding the current page opens so the user can see where they are.
  const activeGroupLabel = navGroups.find((g) => g.label && g.items.some((i) => isPathActive(pathname, i.path)))?.label;
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (activeGroupLabel) setOpenGroups((prev) => (prev.has(activeGroupLabel) ? prev : new Set(prev).add(activeGroupLabel)));
  }, [activeGroupLabel]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  };

  const itemSx = (active: boolean) => ({
    borderRadius: 2,
    mx: 1,
    mb: 0.25,
    py: 0.75,
    px: collapsed ? 1.25 : 1.5,
    minHeight: 36,
    color: active ? SIDEBAR_TEXT_STRONG : SIDEBAR_TEXT,
    bgcolor: active ? SIDEBAR_ACTIVE_BG : 'transparent',
    boxShadow: active ? `inset 3px 0 0 ${ACCENT}` : 'none',
    justifyContent: collapsed ? 'center' : 'flex-start',
    '&:hover': { bgcolor: active ? SIDEBAR_ACTIVE_BG : SIDEBAR_HOVER_BG, color: SIDEBAR_TEXT_STRONG },
    transition: 'background-color 0.15s ease, color 0.15s ease',
  });

  const iconSx = (active: boolean) => ({
    minWidth: collapsed ? 0 : 32,
    color: active ? '#93c5fd' : 'inherit',
    justifyContent: 'center',
  });

  return (
    <Box component="nav" aria-label="Main navigation" sx={{ flex: 1, overflowY: 'auto', py: 1.5 }}>
      {navGroups.map((group, groupIndex) => {
        if (!group.label) {
          return (
            <Box key={`ungrouped-${groupIndex}`} sx={{ mb: 1 }}>
              {group.items.map((item) => {
                const active = isPathActive(pathname, item.path);
                const button = (
                  <ListItemButton
                    key={item.path}
                    component={RouterLink}
                    to={item.path}
                    aria-label={item.label}
                    selected={active}
                    onClick={onNavigate}
                    sx={itemSx(active)}
                  >
                    {item.icon && <ListItemIcon sx={iconSx(active)}>{item.icon}</ListItemIcon>}
                    {!collapsed && <ListItemText primary={item.label} slotProps={{ primary: { fontSize: '0.875rem', fontWeight: active ? 600 : 500 } }} />}
                  </ListItemButton>
                );
                return collapsed ? (
                  <Tooltip key={item.path} title={item.label} placement="right">
                    {button}
                  </Tooltip>
                ) : (
                  button
                );
              })}
            </Box>
          );
        }

        const isOpen = !collapsed && openGroups.has(group.label);
        const groupActive = group.items.some((i) => isPathActive(pathname, i.path));

        return (
          <Box key={group.label} sx={{ mb: 0.5 }}>
            {!collapsed && (
              <ListItemButton
                onClick={() => toggleGroup(group.label!)}
                aria-expanded={isOpen}
                sx={{ ...itemSx(false), color: groupActive ? SIDEBAR_TEXT_STRONG : SIDEBAR_TEXT, mt: 0.5 }}
              >
                {group.icon && <ListItemIcon sx={{ ...iconSx(false), minWidth: 32 }}>{group.icon}</ListItemIcon>}
                <ListItemText
                  primary={group.label}
                  slotProps={{
                    primary: { fontSize: '0.75rem', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase' },
                  }}
                />
                <ExpandMoreRoundedIcon
                  fontSize="small"
                  sx={{ transition: 'transform 0.15s ease', transform: isOpen ? 'rotate(180deg)' : 'none' }}
                />
              </ListItemButton>
            )}
            {collapsed && <Divider sx={{ borderColor: SIDEBAR_BORDER, mx: 2, my: 1 }} />}
            <Collapse in={isOpen} timeout={150} unmountOnExit>
              {group.items.map((item) => {
                const active = isPathActive(pathname, item.path);
                return (
                  <ListItemButton
                    key={item.path}
                    component={RouterLink}
                    to={item.path}
                    aria-label={item.label}
                    selected={active}
                    onClick={onNavigate}
                    sx={{ ...itemSx(active), pl: 3 }}
                  >
                    <ListItemText primary={item.label} slotProps={{ primary: { fontSize: '0.875rem', fontWeight: active ? 600 : 400 } }} />
                  </ListItemButton>
                );
              })}
            </Collapse>
            {collapsed &&
              group.items.map((item) => {
                const active = isPathActive(pathname, item.path);
                const link = (
                  <ListItemButton
                    key={item.path}
                    component={RouterLink}
                    to={item.path}
                    aria-label={item.label}
                    selected={active}
                    sx={itemSx(active)}
                  >
                    {item.icon && <ListItemIcon sx={iconSx(active)}>{item.icon}</ListItemIcon>}
                  </ListItemButton>
                );
                return (
                  <Tooltip key={item.path} title={item.label} placement="right">
                    {link}
                  </Tooltip>
                );
              })}
          </Box>
        );
      })}
    </Box>
  );
}

function SidebarBody({
  navGroups,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  title,
  logoUrl,
  companyName,
  showToggle,
}: {
  navGroups: AppShellNavGroup[];
  collapsed: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  title: string;
  logoUrl?: string | null;
  companyName?: string;
  showToggle: boolean;
}) {
  const { t } = useTranslation('nav');
  const user = useAuthStore((s) => s.user);
  const { logout } = useAuthStore();
  const navigate = useNavigate();
  const [profileAnchor, setProfileAnchor] = useState<null | HTMLElement>(null);
  const canManageOwnSecurity = !user?.is_super_admin && !user?.customer_id;

  const logoutMutation = useMutation({
    mutationFn: apiLogout,
    onSettled: () => {
      logout();
      navigate('/login');
    },
  });

  return (
    <Stack sx={{ height: '100%', bgcolor: SIDEBAR_BG, color: SIDEBAR_TEXT_STRONG }}>
      {/* Brand */}
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.25}
        sx={{ px: collapsed ? 0 : 2.25, height: 64, minHeight: 64, justifyContent: collapsed ? 'center' : 'space-between', borderBottom: `1px solid ${SIDEBAR_BORDER}` }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
          {logoUrl ? (
            <Box component="img" src={logoUrl} alt="" sx={{ height: 28, width: 28, objectFit: 'contain', borderRadius: 1, bgcolor: '#fff', flexShrink: 0 }} />
          ) : (
            <Box sx={{ width: 30, height: 30, borderRadius: 2, bgcolor: ACCENT, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <LocalShippingRoundedIcon sx={{ fontSize: 18, color: '#fff' }} />
            </Box>
          )}
          {!collapsed && (
            <Typography fontWeight={700} fontSize="0.9375rem" noWrap sx={{ color: SIDEBAR_TEXT_STRONG }}>
              {companyName || title}
            </Typography>
          )}
        </Stack>
        {showToggle && !collapsed && onToggleCollapsed && (
          <Tooltip title="Collapse sidebar">
            <IconButton size="small" onClick={onToggleCollapsed} aria-label="Collapse sidebar" sx={{ color: SIDEBAR_TEXT, '&:hover': { color: SIDEBAR_TEXT_STRONG, bgcolor: SIDEBAR_HOVER_BG } }}>
              <ChevronLeftRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      {showToggle && collapsed && onToggleCollapsed && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 1 }}>
          <Tooltip title="Expand sidebar" placement="right">
            <IconButton size="small" onClick={onToggleCollapsed} aria-label="Expand sidebar" sx={{ color: SIDEBAR_TEXT, '&:hover': { color: SIDEBAR_TEXT_STRONG, bgcolor: SIDEBAR_HOVER_BG } }}>
              <MenuRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      <SidebarNav navGroups={navGroups} collapsed={collapsed} onNavigate={onNavigate} />

      {/* Profile + logout */}
      <Box sx={{ borderTop: `1px solid ${SIDEBAR_BORDER}`, p: collapsed ? 1 : 1.5 }}>
        <ListItemButton
          onClick={(e) => setProfileAnchor(e.currentTarget)}
          aria-label={t('accountMenu', { defaultValue: 'Account menu' })}
          sx={{ borderRadius: 2, px: collapsed ? 0 : 1, py: 0.75, justifyContent: collapsed ? 'center' : 'flex-start', '&:hover': { bgcolor: SIDEBAR_HOVER_BG } }}
        >
          <Avatar sx={{ width: 32, height: 32, fontSize: '0.875rem', bgcolor: ACCENT }}>{user?.name?.charAt(0) ?? '?'}</Avatar>
          {!collapsed && (
            <Box sx={{ ml: 1.25, minWidth: 0, textAlign: 'left' }}>
              <Typography fontSize="0.8125rem" fontWeight={600} noWrap sx={{ color: SIDEBAR_TEXT_STRONG }}>
                {user?.name}
              </Typography>
              <Typography fontSize="0.75rem" noWrap sx={{ color: SIDEBAR_TEXT }}>
                {user?.email}
              </Typography>
            </Box>
          )}
        </ListItemButton>
        <Menu anchorEl={profileAnchor} open={!!profileAnchor} onClose={() => setProfileAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
          <MenuItem disabled>{user?.email}</MenuItem>
          <Divider />
          {canManageOwnSecurity && (
            <MenuItem component={RouterLink} to="/app/security" onClick={() => setProfileAnchor(null)}>
              <SecurityRoundedIcon fontSize="small" sx={{ mr: 1 }} />
              {t('accountSecurity')}
            </MenuItem>
          )}
          <MenuItem onClick={() => logoutMutation.mutate()}>
            <LogoutRoundedIcon fontSize="small" sx={{ mr: 1 }} />
            {t('logOut')}
          </MenuItem>
        </Menu>
      </Box>
    </Stack>
  );
}

export function AppShell({
  title,
  navGroups,
  homePath,
  showCommandPalette = true,
  showNotifications = true,
  showCompanyBranding = true,
  children,
}: AppShellProps) {
  const { t } = useTranslation('nav');
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const user = useAuthStore((s) => s.user);

  const { data: company } = useQuery({
    queryKey: ['tenant', 'company'],
    queryFn: fetchCompany,
    enabled: showCompanyBranding,
    retry: false,
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSED_KEY, prev ? '0' : '1');
      return !prev;
    });
  };

  const sidebarWidth = collapsed ? SIDEBAR_RAIL_WIDTH : SIDEBAR_WIDTH;
  const sidebarProps = {
    navGroups,
    title,
    logoUrl: company?.logo_url,
    companyName: company?.name,
    showToggle: isDesktop,
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Desktop: a fixed, collapsible sidebar. */}
      {isDesktop && (
        <Box
          component="aside"
          className="no-print"
          sx={{
            width: sidebarWidth,
            flexShrink: 0,
            position: 'sticky',
            top: 0,
            height: '100vh',
            transition: 'width 0.2s ease',
            borderRight: `1px solid ${SIDEBAR_BORDER}`,
            overflow: 'hidden',
          }}
        >
          <SidebarBody {...sidebarProps} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
        </Box>
      )}

      {/* Mobile: the same navigation, in a drawer. */}
      {!isDesktop && (
        <Drawer
          anchor="left"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          slotProps={{ paper: { sx: { width: SIDEBAR_WIDTH, border: 'none' } } }}
          className="no-print"
        >
          <SidebarBody {...sidebarProps} collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          className="no-print"
          sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
        >
          <Toolbar sx={{ gap: 1, minHeight: 64 }}>
            {!isDesktop && (
              <IconButton onClick={() => setMobileOpen(true)} aria-label={t('openMenu')}>
                <MenuRoundedIcon />
              </IconButton>
            )}

            <Box sx={{ flexGrow: 1, minWidth: 0, display: { xs: 'none', sm: 'block' } }}>
              <Breadcrumbs navGroups={navGroups} homeLabel={company?.name || title} homePath={homePath} />
            </Box>

            <Box sx={{ flexGrow: 1, display: { xs: 'block', sm: 'none' } }} />

            <Stack direction="row" spacing={0.5} alignItems="center">
              {showCommandPalette && <CommandPalette />}
              <LanguageSwitcher />
              <ThemeToggle />
              {showNotifications && <NotificationBell />}
              <Tooltip title={user?.name ?? ''}>
                <Avatar sx={{ width: 32, height: 32, fontSize: '0.875rem', ml: 0.5, bgcolor: ACCENT }}>
                  {user?.name?.charAt(0) ?? '?'}
                </Avatar>
              </Tooltip>
            </Stack>
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ flexGrow: 1, px: { xs: 2, md: 3.5 }, py: { xs: 2.5, md: 3 }, width: '100%', maxWidth: 1440, mx: 'auto', boxSizing: 'border-box' }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}