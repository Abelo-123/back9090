import { useQuery } from '@tanstack/react-query';
import { getServices } from '../api';
import { useApp } from '../context/AppContext';
import type { Service } from '../types';

export function useAllServices() {
    const { services: appServices } = useApp();

    return useQuery<Service[]>({
        queryKey: ['services', 'all'],
        queryFn: async () => {
            const data = await getServices(false);
            return data.map((s: any) => ({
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
        },
        placeholderData: (prev) => (prev && prev.length > 0) ? prev : appServices,
        staleTime: 0,
        refetchOnMount: 'always',
    });
}
