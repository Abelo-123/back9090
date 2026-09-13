import { useQuery } from '@tanstack/react-query';
import { getServices } from '../api';
import type { Service } from '../types';
import { useAverageTimes } from './useAverageTimes';
import { getServiceAverageTime } from '../utils/averageTime';
import { useMemo } from 'react';

export function useServices() {
    const { data: avgTimesMap = {} } = useAverageTimes();

    const queryRes = useQuery<Service[]>({
        queryKey: ['services'],
        queryFn: async () => {
            const data = await getServices(true);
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
                const avg = getServiceAverageTime(rawSvc, avgTimesMap);
                return { ...rawSvc, averageTime: avg, average_time: avg };
            });
        },
        placeholderData: (prev) => prev,
    });

    const enrichedData = useMemo(() => {
        if (!queryRes.data) return queryRes.data;
        return queryRes.data.map(s => {
            const avg = getServiceAverageTime(s, avgTimesMap);
            return { ...s, averageTime: avg, average_time: avg };
        });
    }, [queryRes.data, avgTimesMap]);

    return {
        ...queryRes,
        data: enrichedData,
    };
}
