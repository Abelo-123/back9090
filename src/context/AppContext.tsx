import { createContext, useContext, useState, useCallback, useEffect, useRef, useMemo, type ReactNode } from 'react';
import type { UserProfile, Service, Order, Deposit, Alert, ChatMessage, TabId, ToastMessage, SocialPlatform } from '../types';
import { TOAST_DURATION } from '../constants';
import {
    isTelegramEnv,
    hapticSelection,
    cloudSet,
    cloudGet,
    getInitDataUser,
    getInitDataString,
    getInitDataRaw,
} from '../helpers/telegram';
import * as api from '../api';
import Swal from 'sweetalert2';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAverageTimes } from '../hooks/useAverageTimes';

interface AppState {
    user: UserProfile | null;
    isTelegramApp: boolean;
    services: Service[];
    recommendedIds: number[];
    selectedPlatform: SocialPlatform | null;
    selectedCategory: string | null;
    selectedService: Service | null;
    orders: Order[];
    deposits: Deposit[];
    alerts: Alert[];
    chatMessages: ChatMessage[];
    rateMultiplier: number;
    discountPercent: number;
    holidayName: string;
    maintenanceMode: boolean;
    userCanOrder: boolean;
    marqueeText: string;
    botUsername: string;
    activeTab: TabId;
    toasts: ToastMessage[];
    isLoading: boolean;
    isSyncingBalance: boolean;
    isSyncingServices: boolean;
    unreadAlerts: number;
}

interface AppActions {
    setUser: (user: UserProfile | null) => void;
    setActiveTab: (tab: TabId) => void;
    setSelectedPlatform: (p: SocialPlatform | null) => void;
    setSelectedCategory: (c: string | null) => void;
    setSelectedService: (s: Service | null) => void;
    setOrders: (orders: Order[]) => void;
    setDeposits: (deposits: Deposit[]) => void;
    setAlerts: (alerts: Alert[]) => void;
    setChatMessages: (msgs: ChatMessage[]) => void;
    setBalance: (balance: number) => void;
    setIsLoading: (loading: boolean) => void;
    setUnreadAlerts: (count: number) => void;
    showToast: (type: ToastMessage['type'], message: string) => void;
    removeToast: (id: string) => void;
    refreshServices: () => Promise<void>;
    refreshOrders: () => Promise<void>;
    refreshDeposits: () => Promise<void>;
    refreshAlerts: () => Promise<void>;
}

type AppContextType = AppState & AppActions;

const AppContext = createContext<AppContextType | null>(null);

export function useApp(): AppContextType {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useApp must be used within AppProvider');
    return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
    const isTelegramApp = isTelegramEnv();

    // Track whether we've logged the user's initData payload to the backend
    const initDataLoggedRef = useRef(false);

    const [user, setUser] = useState<UserProfile | null>(() => {
        try {
            const cached = localStorage.getItem('paxyo_user_cache');
            if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed && typeof parsed === 'object' && parsed.first_name) return parsed;
            }
        } catch (e) { }
        const tgUser = getInitDataUser();
        if (tgUser) {
            return {
                id: tgUser.id,
                first_name: tgUser.first_name,
                last_name: tgUser.last_name,
                username: tgUser.username,
                display_name: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '),
                photo_url: tgUser.photo_url ?? '',
                balance: 0,
            } as UserProfile;
        }
        return null;
    });
    const [services, setServices] = useState<Service[]>([]);
    const [recommendedIds, setRecommendedIds] = useState<number[]>([]);
    const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedService, setSelectedService] = useState<Service | null>(null);
    const [deposits, setDeposits] = useState<Deposit[]>([]);
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [activeTab, setActiveTab] = useState<TabId>('order');
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isSyncingBalance, setIsSyncingBalance] = useState(true);
    const [isSyncingServices, setIsSyncingServices] = useState(false);
    const [unreadAlerts, setUnreadAlerts] = useState(0);
    const [settings, _setSettings] = useState({
        rateMultiplier: 1,
        discountPercent: 0,
        holidayName: '',
        maintenanceMode: false,
        userCanOrder: true,
        marqueeText: 'Welcome to Paxyo SMM!',
        topServicesIds: '',
        botUsername: 'paxyo_bot',
    });

    const { data: avgTimesMap = {} } = useAverageTimes();

    const refreshServices = useCallback(async () => {
        try {
            setIsSyncingServices(true);
            const data = await api.getServices(false);
            const transformed: Service[] = data.map((s: any) => ({
                id: s.service || s.id,
                category: s.category,
                name: s.name,
                type: s.type as Service['type'],
                rate: parseFloat(s.rate),
                original_rate: parseFloat(s.original_rate ?? s.rate),
                min: s.min,
                max: s.max,
                averageTime: s.average_time || s.averageTime || '',
                refill: s.refill,
                cancel: s.cancel,
                custom_description: s.custom_description,
            }));
            setServices(transformed);
        } catch (err) {
            console.error('Failed to fetch services:', err);
        } finally {
            setIsSyncingServices(false);
        }
    }, []);

    const queryClient = useQueryClient();

    // Use React Query for orders - Single Source of Truth
    const { data: qOrders = [], refetch: refreshOrders } = useQuery<Order[]>({
        queryKey: ['orders'],
        queryFn: async () => {
            // Check status asynchronously without blocking order list fetch
            api.checkOrderStatus().catch(e => console.error('[Orders Sync] Sync with provider failed:', e));
            const data = await api.getOrders();
            return data.orders || [];
        },
        staleTime: 30000,
    });

    // Backwards compatibilitys for components still using setOrders
    const setOrders = useCallback((newOrders: Order[] | ((old: Order[]) => Order[])) => {
        queryClient.setQueryData(['orders'], newOrders);
    }, [queryClient]);

    const orders = qOrders;

    const refreshDeposits = useCallback(async () => {
        try {
            const initData = await getInitDataString();
            const data = await api.getDeposits(initData);
            setDeposits(data);
        } catch (err) {
            console.error('Failed to refresh deposits:', err);
        }
    }, []);

    const refreshAlerts = useCallback(async () => {
        try {
            const initData = await getInitDataString();
            if (initData) {
                const data = await api.getAlerts();
                if (data) {
                    setAlerts(data.alerts || []);
                    setUnreadAlerts(data.unread_count ?? 0);
                }
            }
        } catch (err) {
            console.error('Failed to refresh alerts:', err);
        }
    }, [setAlerts, setUnreadAlerts]);

    useEffect(() => {
        const loadData = async () => {
            let hasCachedServices = false;
            try {
                // Ensure legacy settings cache key is wiped so no old data ever leaks
                localStorage.removeItem('paxyo_settings_cache');

                const cachedServices = localStorage.getItem('paxyo_services_cache');
                if (cachedServices) {
                    const parsed = JSON.parse(cachedServices);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        const transformed: Service[] = parsed.map((s: any) => ({
                            id: s.service || s.id,
                            category: s.category,
                            name: s.name,
                            type: s.type as Service['type'],
                            rate: parseFloat(s.rate),
                            original_rate: parseFloat(s.original_rate ?? s.rate),
                            min: s.min,
                            max: s.max,
                            averageTime: s.average_time || s.averageTime || '',
                            refill: s.refill,
                            cancel: s.cancel,
                            custom_description: s.custom_description,
                        }));
                        setServices(transformed);
                        hasCachedServices = true;
                    }
                }
            } catch (e) { }

            // Only show full screen loading spinner if we don't have cached services
            if (!hasCachedServices) {
                setIsLoading(true);
            }

            // 1. Fetch Services & Settings in PARALLEL for instant startup
            // NOTE: Settings use cache=false to always get fresh data (critical for maintenance mode)
            try {
                const [servicesRes, settingsRes] = await Promise.allSettled([
                    api.getServices(true),
                    api.getSettings(false)
                ]);

                if (servicesRes.status === 'fulfilled') {
                    const transformed: Service[] = servicesRes.value.map((s: any) => ({
                        id: s.service || s.id,
                        category: s.category,
                        name: s.name,
                        type: s.type as Service['type'],
                        rate: parseFloat(s.rate),
                        original_rate: parseFloat(s.original_rate ?? s.rate),
                        min: s.min,
                        max: s.max,
                        averageTime: s.average_time || s.averageTime || '',
                        refill: s.refill,
                        cancel: s.cancel,
                        custom_description: s.custom_description,
                    }));
                    if (transformed.length > 0) setServices(transformed);
                }

                if (settingsRes.status === 'fulfilled') {
                    const settingsData = settingsRes.value;
                    const rawTopIds = settingsData?.topServicesIds;
                    let topServicesIdsStr = '';
                    let parsedIds: number[] = [];

                    if (Array.isArray(rawTopIds)) {
                        parsedIds = (rawTopIds as any[]).map(n => Number(n)).filter(n => !isNaN(n));
                        topServicesIdsStr = parsedIds.join(', ');
                    } else if (typeof rawTopIds === 'string' && rawTopIds.trim()) {
                        topServicesIdsStr = rawTopIds;
                        parsedIds = rawTopIds
                            .split(',')
                            .map(s => parseInt(s.trim(), 10))
                            .filter(n => !isNaN(n));
                    }

                    _setSettings({
                        rateMultiplier: settingsData.rateMultiplier || 1,
                        discountPercent: settingsData.discountPercent || 0,
                        holidayName: settingsData.holidayName || '',
                        maintenanceMode: settingsData.maintenanceMode || false,
                        userCanOrder: settingsData.userCanOrder !== false,
                        marqueeText: settingsData.marqueeText || 'Welcome to Paxyo SMM!',
                        topServicesIds: topServicesIdsStr,
                        botUsername: settingsData.botUsername || 'paxyo_bot',
                    });

                    setRecommendedIds(parsedIds);
                }
            } catch (err) {
                console.error('Failed to load initial UI data:', err);
            } finally {
                // Instantly unblock UI spinner as soon as initial services/settings are ready!
                setIsLoading(false);
            }

            // 2. Asynchronously load user deposits, orders, and balance in background (does not block UI)
            try {
                const initData = await getInitDataString();
                if (initData) {
                    refreshDeposits();
                    refreshOrders();
                    setIsSyncingBalance(true);
                    api.getBalance(initData).then(res => {
                        if (res.success) setBalance(res.balance);
                    }).catch(() => { }).finally(() => {
                        setIsSyncingBalance(false);
                    });
                } else {
                    setIsSyncingBalance(false);
                }
            } catch (err) {
                console.error('Failed to load user background data:', err);
                setIsSyncingBalance(false);
            }
        };
        loadData();
    }, [refreshServices, refreshDeposits, refreshOrders]);

    const setBalance = useCallback((balance: number) => {
        setUser(prev => {
            const updated = prev ? { ...prev, balance } : ({
                id: 0,
                first_name: 'User',
                last_name: '',
                username: 'user',
                display_name: 'User',
                photo_url: '',
                balance
            } as UserProfile);
            try {
                localStorage.setItem('paxyo_user_cache', JSON.stringify(updated));
            } catch (e) { }
            return updated;
        });
    }, []);

    const showToast = useCallback((type: ToastMessage['type'], message: string) => {
        const id = Date.now().toString() + Math.random().toString(36).slice(2);
        setToasts(prev => [...prev, { id, type, message }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, TOAST_DURATION);
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    // Cascading state resets were moved to explicit UI handlers (OrderPage)
    // to prevent race conditions during unified programmatic selection (SearchPanel).

    useEffect(() => {
        const loadUser = async () => {
            try {
                const tgUser = getInitDataUser();
                if (tgUser) {
                    const initData = await getInitDataString();

                    // Log init data once when we first see the user
                    if (initData && !initDataLoggedRef.current) {
                        // Best-effort logging; ignore errors to avoid breaking UI
                        api.logInitData(initData).catch(() => { /* no-op */ });
                        initDataLoggedRef.current = true;
                    }

                    refreshAlerts();

                    api.authenticateTelegram(initData).then((authResponse) => {
                        if (authResponse.success && authResponse.user) {
                            const uProfile: UserProfile = {
                                id: authResponse.user.id,
                                first_name: authResponse.user.first_name,
                                last_name: authResponse.user.last_name,
                                username: authResponse.user.username,
                                display_name: [authResponse.user.first_name, authResponse.user.last_name].filter(Boolean).join(' '),
                                photo_url: authResponse.user.photo_url || '',
                                balance: authResponse.user.balance,
                                referral_code: authResponse.user.referral_code,
                                referred_by: authResponse.user.referred_by,
                                refers: authResponse.user.refers,
                                phone_number: authResponse.user.phone_number,
                                phone_verified: authResponse.user.phone_verified,
                            };
                            setUser(uProfile);
                            try {
                                localStorage.setItem('paxyo_user_cache', JSON.stringify(uProfile));
                            } catch (e) { }
                        }
                    }).catch(() => {
                        const fallbackUser: UserProfile = {
                            id: tgUser.id,
                            first_name: tgUser.first_name,
                            last_name: tgUser.last_name,
                            username: tgUser.username,
                            display_name: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '),
                            photo_url: tgUser.photo_url ?? '',
                            balance: 0,
                        };
                        setUser(fallbackUser);
                    });
                } else {
                    setIsSyncingBalance(false);
                }
            } catch (e) {
                setIsSyncingBalance(false);
            }
        };
        loadUser();
    }, []);

    // REALTIME STATUS SYNCING (via Server-Sent Events)
    const esRef = useRef<EventSource | null>(null);

    useEffect(() => {
        const initData = getInitDataRaw();
        if (!initData) {
            console.warn('[SSE] No initData available, skipping stream');
            return;
        }

        let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
        let cancelled = false;
        let reconnectDelay = 3000; // Start at 3s, exponential backoff
        const MAX_RECONNECT_DELAY = 30000; // Cap at 30s

        function connect() {
            if (cancelled) return;
            // Close any existing connection 
            if (esRef.current) {
                esRef.current.close();
                esRef.current = null;
            }

            const url = `${api.NODE_API_URL}/orders/stream?initData=${encodeURIComponent(initData!)}`;
            console.log('[SSE] Connecting to', url);
            const es = new EventSource(url);
            esRef.current = es;

            es.onopen = () => {
                console.log('[SSE] Connected successfully');
                reconnectDelay = 3000; // Reset backoff on successful connection
            };

            es.onmessage = (event) => {
                console.log('[SSE] Received:', event.data);
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === 'RECONNECT') {
                        // Server asked us to reconnect (timeout)
                        es.close();
                        esRef.current = null;
                        if (!cancelled) {
                            reconnectTimer = setTimeout(connect, 1000);
                        }
                        return;
                    }

                    if (data.type === 'ORDER_PLACED' && data.order) {
                        // Instantly insert the server-verified order into state
                        setOrders(prev => {
                            // Avoid duplicates (optimistic update may already exist)
                            const exists = prev.some(o => String(o.id) === String(data.order.id) || String(o.api_order_id) === String(data.order.api_order_id));
                            if (exists) {
                                // Replace the optimistic entry with real data
                                return prev.map(o =>
                                    (String(o.id) === String(data.order.id) || String(o.api_order_id) === String(data.order.api_order_id))
                                        ? data.order : o
                                );
                            }
                            return [data.order, ...prev];
                        });
                        if (data.new_balance !== undefined) {
                            setBalance(data.new_balance);
                        }
                    }

                    if (data.type === 'ORDER_UPDATED' && data.order) {
                        // Inline-patch the specific order — no full refresh needed
                        setOrders(prev => prev.map(o =>
                            (String(o.id) === String(data.order.id) || String(o.api_order_id) === String(data.order.api_order_id))
                                ? { ...o, status: data.order.status, start_count: data.order.start_count, remains: data.order.remains }
                                : o
                        ));

                        if (data.refunded) {
                            // Refresh balance after refund
                            getInitDataString().then(initStr => {
                                if (initStr) {
                                    api.getBalance(initStr).then(b => {
                                        if (b.success) setBalance(b.balance);
                                    }).catch(() => { });
                                }
                            });

                            Swal.fire({
                                title: 'Order Updated',
                                text: 'An order was refunded. The amount has been credited to your balance!',
                                icon: 'info',
                                confirmButtonColor: '#3498db'
                            });
                        }
                    }
                } catch (e) {
                    console.error('[SSE] Parse error:', e);
                }
            };

            es.onerror = (err) => {
                console.warn(`[SSE] Connection error, will reconnect in ${reconnectDelay / 1000}s`, err);
                es.close();
                esRef.current = null;
                if (!cancelled) {
                    reconnectTimer = setTimeout(connect, reconnectDelay);
                    // Exponential backoff: 3s → 6s → 12s → 24s → 30s (capped)
                    reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
                }
            };
        }

        connect();

        return () => {
            cancelled = true;
            if (reconnectTimer) clearTimeout(reconnectTimer);
            if (esRef.current) {
                esRef.current.close();
                esRef.current = null;
            }
        };
    }, [setBalance]);

    const handleSetActiveTab = useCallback((tab: TabId) => {
        setActiveTab(tab);
        if (isTelegramApp) {
            hapticSelection();
            void cloudSet('last_tab', tab);
        }
    }, [isTelegramApp]);

    const handleSetSelectedPlatform = useCallback((p: SocialPlatform | null) => {
        setSelectedPlatform(p);
        if (p && isTelegramApp) hapticSelection();
    }, [isTelegramApp]);

    const handleSetSelectedService = useCallback((s: Service | null) => {
        setSelectedService(s);
        if (s && isTelegramApp) hapticSelection();
    }, [isTelegramApp]);

    useEffect(() => {
        if (!isTelegramApp) return;
        void (async () => {
            const val = await cloudGet('last_tab');
            if (val && ['order', 'history', 'deposit', 'more'].includes(val)) {
                setActiveTab(val as TabId);
            }
        })();
    }, [isTelegramApp]);

    const enrichedServices = useMemo(() => {
        if (!services || services.length === 0) return [];
        return services.map(s => {
            const key = String(s.id || s.service || '');
            const liveAvg = avgTimesMap[key];
            const avgTime = (liveAvg && liveAvg.trim()) ? liveAvg.trim() : (s.averageTime || s.average_time || '');
            return {
                ...s,
                averageTime: avgTime,
                average_time: avgTime,
            };
        });
    }, [services, avgTimesMap]);

    const enrichedSelectedService = useMemo(() => {
        if (!selectedService) return null;
        const key = String(selectedService.id || selectedService.service || '');
        const liveAvg = avgTimesMap[key];
        const avgTime = (liveAvg && liveAvg.trim()) ? liveAvg.trim() : (selectedService.averageTime || selectedService.average_time || '');
        return {
            ...selectedService,
            averageTime: avgTime,
            average_time: avgTime,
        };
    }, [selectedService, avgTimesMap]);

    const value = useMemo<AppContextType>(() => ({
        user,
        isTelegramApp,
        services: enrichedServices,
        recommendedIds,
        selectedPlatform,
        selectedCategory,
        selectedService: enrichedSelectedService,
        orders,
        deposits,
        alerts,
        chatMessages,
        rateMultiplier: settings.rateMultiplier,
        discountPercent: settings.discountPercent,
        holidayName: settings.holidayName,
        maintenanceMode: settings.maintenanceMode,
        userCanOrder: settings.userCanOrder,
        marqueeText: settings.marqueeText,
        botUsername: settings.botUsername,
        activeTab,
        toasts,
        isLoading,
        isSyncingBalance,
        isSyncingServices,
        unreadAlerts,
        setUser,
        setActiveTab: handleSetActiveTab,
        setSelectedPlatform: handleSetSelectedPlatform,
        setSelectedCategory,
        setSelectedService: handleSetSelectedService,
        setOrders,
        setDeposits,
        setAlerts,
        setChatMessages,
        setBalance,
        setIsLoading,
        setUnreadAlerts,
        showToast,
        removeToast,
        refreshServices,
        refreshOrders: async () => { await refreshOrders(); },
        refreshDeposits,
        refreshAlerts,
    }), [
        user, isTelegramApp, enrichedServices, recommendedIds, selectedPlatform,
        selectedCategory, enrichedSelectedService, orders, deposits, alerts, chatMessages,
        settings, activeTab, toasts, isLoading, isSyncingBalance, isSyncingServices, unreadAlerts,
        handleSetActiveTab, handleSetSelectedPlatform, handleSetSelectedService,
        showToast, removeToast, refreshServices, refreshOrders, refreshDeposits, refreshAlerts, setBalance
    ]);

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
