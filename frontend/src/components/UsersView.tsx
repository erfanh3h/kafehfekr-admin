import React, { useState, useEffect } from 'react';
import {
  Search,
  Eye,
  Coins,
  Ban,
  CheckCircle,
  Trash2,
  RefreshCw,
  X,
  Download,
  LockOpen,
  Copy,
  Users,
  Send,
  LogOut,
  Clock,
  ArrowUpDown,
} from 'lucide-react';
import { ApiService } from '../services/api';
import { AdminUser, ConfirmDialogOptions, LangCode, UserItem } from '../types';
import { buildCsvContent, formatDateTime, formatNumber, hasAdminPermission } from '../utils/adminUtils';
import { Pagination } from './Pagination';

interface UsersViewProps {
  currentAdmin: AdminUser | null;
  initialFilter?: 'all' | 'real' | 'bot' | 'banned' | 'locked';
  onOpenDetails: (user: UserItem, initialTab?: 'overview' | 'games' | 'purchases' | 'edit' | 'notify') => void;
  onOpenAdjustCurrency: (user: UserItem) => void;
  onConfirm: (opts: ConfirmDialogOptions) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  lang: LangCode;
}

export const UsersView: React.FC<UsersViewProps> = ({
  currentAdmin,
  initialFilter = 'all',
  onOpenDetails,
  onOpenAdjustCurrency,
  onConfirm,
  onNotify,
  lang,
}) => {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'real' | 'bot' | 'banned' | 'locked'>(initialFilter);
  const [sortBy, setSortBy] = useState('join_date');
  const [sortOrder, setSortOrder] = useState<-1 | 1>(-1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Temporary / Permanent Ban modal state
  const [banTarget, setBanTarget] = useState<UserItem | null>(null);
  const [banDurationHours, setBanDurationHours] = useState<number>(24);
  const [banReason, setBanReason] = useState('');
  const [banSubmitting, setBanSubmitting] = useState(false);

  const canWriteUsers = hasAdminPermission(currentAdmin, 'users:write');
  const canWriteEconomy = hasAdminPermission(currentAdmin, 'economy:write');
  const canSendNotice = hasAdminPermission(currentAdmin, 'notifications:write');

  const fetchUsers = async (overrides?: {
    page?: number;
    limit?: number;
    search?: string;
    filter_type?: 'all' | 'real' | 'bot' | 'banned' | 'locked';
    sort_by?: string;
    sort_order?: -1 | 1;
  }) => {
    const reqPage = overrides?.page ?? page;
    const reqLimit = overrides?.limit ?? limit;
    const reqSearch = overrides?.search !== undefined ? overrides.search : appliedSearch;
    const reqFilter = overrides?.filter_type ?? filterType;
    const reqSort = overrides?.sort_by ?? sortBy;
    const reqOrder = overrides?.sort_order ?? sortOrder;

    setLoading(true);
    try {
      const res = await ApiService.listUsers({
        page: reqPage,
        limit: reqLimit,
        search: reqSearch || undefined,
        filter_type: reqFilter,
        sort_by: reqSort,
        sort_order: reqOrder,
      });
      setUsers(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 1);
      setSelectedIds([]);
    } catch (err: any) {
      onNotify(err.message || 'خطا در دریافت لیست کاربران', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setFilterType(initialFilter);
    setPage(1);
  }, [initialFilter]);

  useEffect(() => {
    fetchUsers();
  }, [page, limit, filterType, sortBy, sortOrder, appliedSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setPage(1);
    setAppliedSearch('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === users.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(users.map((u) => u._id));
    }
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      onNotify(lang === 'fa' ? `شناسه ${id} کپی شد.` : `Copied ID ${id}.`, 'info');
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleToggleBan = (user: UserItem) => {
    const nextActive = !user.is_active;
    if (!nextActive) {
      setBanTarget(user);
      setBanDurationHours(24);
      setBanReason('');
      return;
    }
    onConfirm({
      title: lang === 'fa' ? 'رفع مسدودی بازیکن' : 'Unban Player',
      message:
        lang === 'fa'
          ? `آیا از رفع مسدودی حساب «${user.username || user._id}» اطمینان دارید؟`
          : `Are you sure you want to unban "${user.username || user._id}"?`,
      variant: 'primary',
      confirmLabel: lang === 'fa' ? 'رفع مسدودی' : 'Unban',
      onConfirm: async () => {
        try {
          await ApiService.toggleBan(user._id, true, 'Admin unban');
          onNotify(
            lang === 'fa'
              ? `حساب ${user.username || user._id} رفع مسدودی شد.`
              : `Unbanned ${user.username || user._id}.`,
            'success'
          );
          fetchUsers();
        } catch (err: any) {
          onNotify(err.message, 'error');
        }
      },
    });
  };

  const handleConfirmBanModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banTarget) return;
    setBanSubmitting(true);
    try {
      await ApiService.toggleBan(
        banTarget._id,
        false,
        banReason.trim() || 'Admin moderation',
        banDurationHours > 0 ? banDurationHours : null
      );
      onNotify(
        lang === 'fa'
          ? `بازیکن ${banTarget.username || banTarget._id} مسدود شد.`
          : `Banned ${banTarget.username || banTarget._id}.`,
        'success'
      );
      setBanTarget(null);
      fetchUsers();
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setBanSubmitting(false);
    }
  };

  const handleForceLogout = (user: UserItem) => {
    onConfirm({
      title: lang === 'fa' ? 'اخراج فوری از نشست آنلاین' : 'Force Logout Online Session',
      message:
        lang === 'fa'
          ? `تمام اتصالات آنلاین «${user.username || user._id}» بلافاصله قطع می‌شود (بدون مسدود کردن حساب). ادامه می‌دهید؟`
          : `Disconnect all active sockets for "${user.username || user._id}" without banning?`,
      variant: 'warning',
      confirmLabel: lang === 'fa' ? 'قطع نشست' : 'Force Logout',
      onConfirm: async () => {
        try {
          const res = await ApiService.forceLogoutUser(user._id, 'Admin kick');
          onNotify(
            res.reachable
              ? lang === 'fa'
                ? `نشست بازیکن قطع شد (${formatNumber(res.kicked, lang)} اتصال).`
                : `Disconnected ${res.kicked} socket(s).`
              : lang === 'fa'
              ? 'سرور ریل‌تایم در دسترس نبود.'
              : 'Realtime backend unreachable.',
            res.reachable ? 'success' : 'info'
          );
        } catch (err: any) {
          onNotify(err.message, 'error');
        }
      },
    });
  };

  const handleResetLocks = async (user: UserItem) => {
    try {
      await ApiService.resetUserLocks(user._id);
      onNotify(
        lang === 'fa'
          ? `قفل بازی ${user.username || user._id} پاک شد.`
          : `Cleared match locks for ${user.username || user._id}.`,
        'success'
      );
      fetchUsers();
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleBulkUnlock = () => {
    if (selectedIds.length === 0) return;
    onConfirm({
      title: lang === 'fa' ? 'رفع قفل گروهی بازیکنان' : 'Bulk Release Player Locks',
      message:
        lang === 'fa'
          ? `قفل بازی برای ${selectedIds.length} بازیکن انتخاب‌شده پاک می‌شود. ادامه می‌دهید؟`
          : `Clear open game locks for ${selectedIds.length} selected players?`,
      variant: 'warning',
      confirmLabel: lang === 'fa' ? 'رفع قفل' : 'Release Locks',
      onConfirm: async () => {
        try {
          const res = await ApiService.bulkResetLocks(selectedIds);
          onNotify(
            lang === 'fa'
              ? `قفل ${res.modified_count} بازیکن پاک شد.`
              : `Cleared locks for ${res.modified_count} players.`,
            'success'
          );
          fetchUsers();
        } catch (err: any) {
          onNotify(err.message, 'error');
        }
      },
    });
  };

  const handleDeleteUser = (user: UserItem) => {
    onConfirm({
      title: lang === 'fa' ? 'حذف دائمی حساب بازیکن' : 'Permanently Delete Player',
      message:
        lang === 'fa'
          ? `حساب «${user.username || user._id}» به صورت دائمی حذف خواهد شد و این عملیات قابل بازگشت نیست.`
          : `Account "${user.username || user._id}" will be permanently deleted. This action cannot be undone.`,
      variant: 'danger',
      confirmLabel: lang === 'fa' ? 'حذف دائمی' : 'Delete Forever',
      onConfirm: async () => {
        try {
          await ApiService.deleteUser(user._id);
          onNotify(lang === 'fa' ? 'حساب کاربر حذف شد.' : 'User account deleted.', 'success');
          fetchUsers();
        } catch (err: any) {
          onNotify(err.message, 'error');
        }
      },
    });
  };

  const handleExportCSV = () => {
    const targetList = selectedIds.length > 0 ? users.filter((u) => selectedIds.includes(u._id)) : users;
    const headers = ['ID', 'Username', 'Phone', 'Coins', 'Score', 'XP', 'Status', 'OpenGameID'];
    const rows = targetList.map((u) => [
      u._id,
      u.username || '',
      u.phone || '',
      u.coin || 0,
      u.score || 0,
      u.xp || 0,
      u.is_active === false ? 'Banned' : 'Active',
      u.open_game_id || u.open_pre_game_id || '',
    ]);
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kafehfekr_players_p${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(lang === 'fa' ? 'فایل CSV آماده و دانلود شد.' : 'CSV exported.', 'success');
  };

  return (
    <div className="page-body">
      <div className="page-header">
        <div>
          <h1 className="page-title">{lang === 'fa' ? 'مدیریت بازیکنان' : 'Player Directory'}</h1>
          <p className="page-subtitle">
            {lang === 'fa'
              ? `مجموع نتایج: ${formatNumber(total, lang)} بازیکن — جستجو، فیلتر قفل‌شده‌ها و مدیریت دارایی`
              : `${formatNumber(total, lang)} matching players — inspect profiles, balances, and locks`}
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={handleExportCSV} disabled={users.length === 0}>
            <Download size={15} />
            <span>{lang === 'fa' ? 'خروجی CSV' : 'Export CSV'}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fetchUsers()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>{lang === 'fa' ? 'بروزرسانی' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="toolbar">
        <form onSubmit={handleSearchSubmit} className="search-box">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="input-field"
            placeholder={lang === 'fa' ? 'جستجوی نام کاربری، شناسه یا شماره...' : 'Search username, ID, or phone...'}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label={lang === 'fa' ? 'جستجوی بازیکن' : 'Search players'}
          />
          {(searchInput || appliedSearch) && (
            <button
              type="button"
              className="search-clear"
              onClick={handleClearSearch}
              aria-label={lang === 'fa' ? 'پاک کردن جستجو' : 'Clear search'}
            >
              <X size={14} />
            </button>
          )}
        </form>

        <div className="toolbar-group">
          <div className="segmented" role="tablist">
            {(
              [
                ['all', 'همه', 'All'],
                ['real', 'واقعی', 'Real'],
                ['locked', 'گیرکرده', 'Locked'],
                ['banned', 'مسدود', 'Banned'],
                ['bot', 'ربات', 'Bots'],
              ] as const
            ).map(([key, fa, en]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filterType === key}
                className={`segmented-btn ${filterType === key ? 'active' : ''}`}
                onClick={() => {
                  setFilterType(key);
                  setPage(1);
                }}
              >
                {lang === 'fa' ? fa : en}
              </button>
            ))}
          </div>

          <select
            className="select-field"
            style={{ width: 'auto', minWidth: 150 }}
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            aria-label={lang === 'fa' ? 'مرتب‌سازی' : 'Sort players'}
          >
            <option value="join_date">{lang === 'fa' ? 'تاریخ عضویت' : 'Join Date'}</option>
            <option value="score">{lang === 'fa' ? 'امتیاز' : 'Score'}</option>
            <option value="coin">{lang === 'fa' ? 'سکه' : 'Coins'}</option>
            <option value="xp">{lang === 'fa' ? 'XP' : 'XP'}</option>
            <option value="last_time_played">{lang === 'fa' ? 'آخرین فعالیت' : 'Last Active'}</option>
            <option value="username">{lang === 'fa' ? 'نام کاربری' : 'Username'}</option>
          </select>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSortOrder((prev) => (prev === -1 ? 1 : -1));
              setPage(1);
            }}
            title={
              sortOrder === -1
                ? lang === 'fa' ? 'نزولی (بیشترین/جدیدترین)' : 'Descending'
                : lang === 'fa' ? 'صعودی (کمترین/قدیمی‌ترین)' : 'Ascending'
            }
          >
            <ArrowUpDown size={14} />
            <span>{sortOrder === -1 ? (lang === 'fa' ? 'نزولی' : 'Desc') : lang === 'fa' ? 'صعودی' : 'Asc'}</span>
          </button>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="bulk-bar">
          <div style={{ fontSize: 13, fontWeight: 600 }}>
            {formatNumber(selectedIds.length, lang)}{' '}
            {lang === 'fa' ? 'بازیکن انتخاب شده است' : 'players selected'}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {canWriteUsers && (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleBulkUnlock}>
                <LockOpen size={14} />
                <span>{lang === 'fa' ? 'رفع قفل انتخاب‌شده‌ها' : 'Clear Selected Locks'}</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCSV}>
              <Download size={14} />
              <span>{lang === 'fa' ? 'خروجی CSV انتخابی' : 'Export Selected'}</span>
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelectedIds([])}>
              {lang === 'fa' ? 'لغو انتخاب' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <input
                  type="checkbox"
                  checked={users.length > 0 && selectedIds.length === users.length}
                  onChange={toggleSelectAll}
                  aria-label={lang === 'fa' ? 'انتخاب همه' : 'Select all'}
                />
              </th>
              <th>{lang === 'fa' ? 'بازیکن' : 'Player'}</th>
              <th>{lang === 'fa' ? 'شماره تماس' : 'Phone'}</th>
              <th>{lang === 'fa' ? 'سکه' : 'Coins'}</th>
              <th>{lang === 'fa' ? 'امتیاز / XP' : 'Score / XP'}</th>
              <th>{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
              <th style={{ width: 170 }}>{lang === 'fa' ? 'عملیات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={7}>
                    <div className="skeleton" style={{ width: '100%', height: 18 }} />
                  </td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <div className="empty-state">
                    <Users size={26} />
                    <span>{lang === 'fa' ? 'هیچ بازیکنی با این فیلتر یافت نشد.' : 'No players match your filter.'}</span>
                  </div>
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const isBot = u._id.startsWith('bot_') || u._id.startsWith('test_bot');
                const isLocked = Boolean(u.open_game_id || u.open_pre_game_id);
                const isSelected = selectedIds.includes(u._id);
                return (
                  <tr key={u._id} className={isSelected ? 'row-selected' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(u._id)}
                        aria-label={`Select ${u.username || u._id}`}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button type="button" className="link-btn" onClick={() => onOpenDetails(u)}>
                            {u.username || (lang === 'fa' ? 'بدون نام' : 'Unnamed')}
                          </button>
                          {isBot && <span className="tag violet">BOT</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span className="mono text-muted" style={{ fontSize: 11.5 }}>{u._id}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyId(u._id)}
                            title={lang === 'fa' ? 'کپی شناسه' : 'Copy ID'}
                            aria-label={`Copy ID ${u._id}`}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-muted)',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              padding: 2,
                            }}
                          >
                            <Copy size={11} />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="mono text-secondary">{u.phone || '—'}</td>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                      {formatNumber(u.coin, lang)}
                    </td>
                    <td>
                      <div className="mono">
                        <span className="text-emerald" style={{ fontWeight: 600 }}>
                          {formatNumber(u.score, lang)}
                        </span>
                        <span className="meta-sep" style={{ margin: '0 6px' }}>·</span>
                        <span className="text-muted" style={{ fontSize: 12 }}>
                          {formatNumber(u.xp, lang)} XP
                        </span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span className={`status-label ${u.is_active === false ? 'crimson' : 'emerald'}`}>
                          <span className={`status-dot ${u.is_active === false ? 'offline' : 'online'}`} />
                          {u.is_active === false
                            ? lang === 'fa' ? 'مسدود' : 'Banned'
                            : lang === 'fa' ? 'فعال' : 'Active'}
                        </span>
                        {u.is_active === false && u.ban_until && (
                          <span className="mono text-muted" style={{ fontSize: 10.5, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} />
                            {formatDateTime(u.ban_until, lang)}
                          </span>
                        )}
                        {isLocked && (
                          <span className="status-label amber" style={{ fontSize: 11.5 }}>
                            {lang === 'fa' ? 'قفل بازی فعال' : 'Locked in match'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-icon sm"
                          onClick={() => onOpenDetails(u)}
                          title={lang === 'fa' ? 'جزئیات و ویرایش' : 'Details & Edit'}
                          aria-label={`Inspect ${u.username || u._id}`}
                        >
                          <Eye size={14} />
                        </button>
                        {canSendNotice && (
                          <button
                            type="button"
                            className="btn-icon sm"
                            onClick={() => onOpenDetails(u, 'notify')}
                            title={lang === 'fa' ? 'ارسال پیام / اعلان مستقیم' : 'Send Direct Message'}
                            aria-label={`Send direct message to ${u.username || u._id}`}
                          >
                            <Send size={14} className="text-accent" />
                          </button>
                        )}
                        {canWriteEconomy && (
                          <button
                            type="button"
                            className="btn-icon sm"
                            onClick={() => onOpenAdjustCurrency(u)}
                            title={lang === 'fa' ? 'تغییر سکه / امتیاز' : 'Adjust Currency'}
                            aria-label={`Adjust currency for ${u.username || u._id}`}
                          >
                            <Coins size={14} className="text-accent" />
                          </button>
                        )}
                        {canWriteUsers && isLocked && (
                          <button
                            type="button"
                            className="btn-icon sm"
                            onClick={() => handleResetLocks(u)}
                            title={lang === 'fa' ? 'رفع قفل بازی' : 'Clear Match Lock'}
                            aria-label={`Clear lock for ${u.username || u._id}`}
                          >
                            <LockOpen size={14} className="text-amber" />
                          </button>
                        )}
                        {canWriteUsers && !isBot && (
                          <button
                            type="button"
                            className="btn-icon sm"
                            onClick={() => handleForceLogout(u)}
                            title={lang === 'fa' ? 'اخراج فوری از نشست (Kick)' : 'Force Logout (Kick)'}
                            aria-label={`Force logout ${u.username || u._id}`}
                          >
                            <LogOut size={14} className="text-amber" />
                          </button>
                        )}
                        {canWriteUsers && (
                          <button
                            type="button"
                            className={`btn-icon sm ${u.is_active === false ? '' : 'danger'}`}
                            onClick={() => handleToggleBan(u)}
                            title={
                              u.is_active === false
                                ? lang === 'fa' ? 'رفع مسدودی' : 'Unban'
                                : lang === 'fa' ? 'مسدود کردن (موقت / دائم)' : 'Ban (Temp / Perm)'
                            }
                            aria-label={`${u.is_active === false ? 'Unban' : 'Ban'} ${u.username || u._id}`}
                          >
                            {u.is_active === false ? (
                              <CheckCircle size={14} className="text-emerald" />
                            ) : (
                              <Ban size={14} />
                            )}
                          </button>
                        )}
                        {canWriteUsers && (
                          <button
                            type="button"
                            className="btn-icon sm danger"
                            onClick={() => handleDeleteUser(u)}
                            title={lang === 'fa' ? 'حذف حساب' : 'Delete Account'}
                            aria-label={`Delete ${u.username || u._id}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          lang={lang}
          alwaysShowWhenTotalPositive
        />
      </div>

      {/* Ban Modal (Temporary / Permanent) */}
      {banTarget && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => !banSubmitting && setBanTarget(null)}
        >
          <div className="modal-content modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <Ban size={17} className="text-crimson" />
                <span>{lang === 'fa' ? 'مسدود کردن بازیکن' : 'Ban Player'}</span>
              </div>
              <button type="button" className="btn-icon sm" onClick={() => setBanTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmBanModal}>
              <div className="modal-body">
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  <span className="text-muted">{lang === 'fa' ? 'بازیکن:' : 'Player:'}</span>{' '}
                  <strong>{banTarget.username || banTarget._id}</strong>{' '}
                  <span className="mono text-muted">({banTarget._id})</span>
                </div>

                <div className="input-group">
                  <label className="input-label">{lang === 'fa' ? 'مدت زمان مسدودی' : 'Ban Duration'}</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(
                      [
                        [1, '۱ ساعت', '1h'],
                        [24, '۲۴ ساعت', '24h'],
                        [72, '۳ روز', '3d'],
                        [168, '۷ روز', '7d'],
                        [720, '۳۰ روز', '30d'],
                        [0, 'دائمی', 'Permanent'],
                      ] as const
                    ).map(([hrs, fa, en]) => (
                      <button
                        key={hrs}
                        type="button"
                        className={`btn btn-sm ${banDurationHours === hrs ? 'btn-danger-solid' : 'btn-secondary'}`}
                        onClick={() => setBanDurationHours(hrs)}
                      >
                        {lang === 'fa' ? fa : en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="input-group">
                  <label className="input-label">{lang === 'fa' ? 'علت مسدودی' : 'Ban Reason'}</label>
                  <input
                    type="text"
                    className="input-field"
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder={lang === 'fa' ? 'مثلاً تقلب یا توهین در چت...' : 'e.g. Cheating or chat abuse...'}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setBanTarget(null)} disabled={banSubmitting}>
                  {lang === 'fa' ? 'انصراف' : 'Cancel'}
                </button>
                <button type="submit" className="btn btn-danger-solid" disabled={banSubmitting}>
                  {banSubmitting
                    ? lang === 'fa' ? 'در حال اعمال...' : 'Banning...'
                    : banDurationHours === 0
                    ? lang === 'fa' ? 'مسدودی دائمی' : 'Ban Permanently'
                    : lang === 'fa' ? 'اعمال مسدودی موقت' : 'Apply Temp Ban'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
