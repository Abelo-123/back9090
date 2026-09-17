import { useQuery } from '@tanstack/react-query';
import { getAverageTimes } from '../api';

const LOCAL_STORAGE_KEY = 'paxyoo_average_times_cache';

export function useAverageTimes() {
    return useQuery<Record<string, string>>({
        queryKey: ['average-times'],
        queryFn: async () => {
            // Trigger live revalidation with backend
            const freshData = await getAverageTimes(true);
            if (freshData && Object.keys(freshData).length > 0) {
                try {
                    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(freshData));
                } catch (e) {
                    console.error('[SWR] Failed to save average times to localStorage:', e);
                }
            }
            return freshData;
        },
        initialData: () => {
            try {
                const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
                if (cached) {
                    const parsed = JSON.parse(cached);
                    if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
                        return parsed;
                    }
                }
            } catch (e) {}
            return undefined;
        },
        staleTime: 0,                         // Stale immediately -> triggers background revalidation on app open (instant SWR)
        refetchInterval: 30 * 1000,           // Revalidate in background every 30 seconds
        refetchOnWindowFocus: true,           // Revalidate on window focus
        refetchOnMount: 'always',             // Revalidate immediately when hook mounts
        placeholderData: (prev) => prev,       // Serve stale data while background fetch completes (zero latency)
        retry: 2,
    });
}
