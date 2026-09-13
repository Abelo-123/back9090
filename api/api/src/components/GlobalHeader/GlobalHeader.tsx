import { useApp } from '../../context/AppContext';
import { BadgeSkeleton, TextSkeleton } from '../Skeleton/SkeletonLoader';
import { Avatar, Button } from '@telegram-apps/telegram-ui';

interface Props {
    onSearchClick: () => void;
    onNotificationClick: () => void;
}

export function GlobalHeader({ onSearchClick, onNotificationClick }: Props) {
    const { user, isSyncingBalance, unreadAlerts, setActiveTab } = useApp();

    return (
        <div className="global-header">
            <div className="global-header__left">
                <Avatar 
                    size={48} 
                    src={user?.photo_url} 
                    acronym={user?.first_name ? user.first_name[0] : 'U'} 
                    style={{ border: '2px solid rgba(124,92,252,0.4)' }}
                />
                <div className="global-header__info">
                    <div className="global-header__name">
                        {user?.first_name ? `${user.first_name} 🕊` : <TextSkeleton width="80px" />}
                    </div>
                    <div className="global-header__balance">
                        {isSyncingBalance ? (
                            <BadgeSkeleton style={{ width: '70px', height: '16px' }} />
                        ) : user ? (
                            `${Number(user.balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`
                        ) : (
                            '0.00 ETB'
                        )}
                        <span 
                            onClick={() => setActiveTab('deposit')} 
                            style={{ marginLeft: 8, color: 'var(--tg-theme-link-color)', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
                        >
                            + ADD FUNDS
                        </span>
                    </div>
                </div>
            </div>
            <div className="global-header__actions">
                <div style={{ position: 'relative' }}>
                    <Button
                        mode="plain"
                        className="global-header__action-btn"
                        onClick={onNotificationClick}
                        style={{ padding: 8 }}
                    >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                        </svg>
                    </Button>
                    {unreadAlerts > 0 && (
                        <span className="global-header__badge">
                            {unreadAlerts > 9 ? '9+' : unreadAlerts}
                        </span>
                    )}
                </div>
                <Button
                    mode="plain"
                    className="global-header__action-btn global-header__action-btn--search"
                    onClick={onSearchClick}
                    style={{ padding: 8, color: 'var(--accent-secondary)' }}
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                </Button>
            </div>
        </div>
    );
}
