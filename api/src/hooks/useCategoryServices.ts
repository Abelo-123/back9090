import { useQuery } from '@tanstack/react-query';
import { getServicesByCategory } from '../api';
import { useApp } from '../context/AppContext';
import { useMemo } from 'react';
import type { Service } from '../types';

export function useCategoryServices(category?: string, ids?: number[]) {
    const { services: appServices } = useApp();

    const derivedServices = useMemo(() => {
        if (!category) return [];
        if (category === 'Top Services') {
            if (!ids || ids.length === 0) return [];
            const idSet = new Set(ids);
            return appServices.filter(s => idSet.has(s.id));
        }
        return appServices.filter(s => s.category === category);
    }, [appServices, category, ids]);

    return useQuery<Service[]>({
        queryKey: ['services', 'category', category, ids?.join(',')],
        queryFn: async () => {
            try {
                const data = await getServicesByCategory(
                    category,
                    category === 'Top Services' ? ids : undefined
                );
                
                // Transform the Node.js API response to the format used by the frontend
                return data.map((s: any) => ({
                    id: s.service || s.id,
                    category: s.category,
                    name: s.name,
                    type: s.type,
                    rate: parseFloat(s.rate),
                    original_rate: parseFloat(s.original_rate ?? s.rate),
                    min: s.min,
                    max: s.max,
                    averageTime: s.average_time || s.averageTime || '',
                    refill: s.refill,
                    cancel: s.cancel,
                    custom_description: s.custom_description,
                }));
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
}
