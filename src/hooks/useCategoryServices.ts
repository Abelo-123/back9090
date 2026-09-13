import { useQuery } from '@tanstack/react-query';
import { getServicesByCategory } from '../api';
import { useApp } from '../context/AppContext';
import { useMemo } from 'react';
import type { Service } from '../types';
import { useAverageTimes } from './useAverageTimes';
import { getServiceAverageTime } from '../utils/averageTime';

export function useCategoryServices(category?: string, ids?: number[]) {
    const { services: appServices } = useApp();
    const { data: avgTimesMap = {} } = useAverageTimes();

    const derivedServices = useMemo(() => {
        if (!category) return [];
        let list: Service[] = [];
        if (category === 'Top Services') {
            if (!ids || ids.length === 0) return [];
            const idSet = new Set(ids);
            list = appServices.filter(s => idSet.has(s.id));
        } else {
            list = appServices.filter(s => s.category === category);
        }

        return list.map(s => {
            const avg = getServiceAverageTime(s, avgTimesMap);
            return { ...s, averageTime: avg, average_time: avg };
        });
    }, [appServices, category, ids, avgTimesMap]);

    const queryRes = useQuery<Service[]>({
        queryKey: ['services', 'category', category, ids?.join(',')],
        queryFn: async () => {
            try {
                const data = await getServicesByCategory(
                    category,
                    category === 'Top Services' ? ids : undefined
                );

                return data.map((s: any) => {
                    const rawSvc = {
                        id: s.service || s.id,
                        category: s.category,
                        name: s.name,
                        type: s.type,
                        rate: parseFloat(s.rate),
                        original_rate: parseFloat(s.original_rate ?? s.rate),
                        min: s.min,
                        max: s.max,
                        averageTime: s.average_time || s.averageTime || '',
                        average_time: s.average_time || s.averageTime || '',
                        refill: s.refill,
                        cancel: s.cancel,
                        custom_description: s.custom_description,
                    };
                    const avgTime = getServiceAverageTime(rawSvc, avgTimesMap);
                    return { ...rawSvc, averageTime: avgTime, average_time: avgTime };
                });
            } catch (err) {
                console.warn('[useCategoryServices] Fetch failed, using SWR cached fallback:', err);
                if (derivedServices && derivedServices.length > 0) {
                    return derivedServices;
                }
                throw err;
            }
        },
        enabled: !!category || !!(ids && ids.length > 0),
        placeholderData: (prev) => (prev && prev.length > 0) ? prev : derivedServices,
        staleTime: 0,
        refetchOnMount: 'always',
    });

    const enrichedQueryData = useMemo(() => {
        if (!queryRes.data) return queryRes.data;
        return queryRes.data.map(s => {
            const avg = getServiceAverageTime(s, avgTimesMap);
            return { ...s, averageTime: avg, average_time: avg };
        });
    }, [queryRes.data, avgTimesMap]);

    return {
        ...queryRes,
        data: enrichedQueryData,
    };
}
