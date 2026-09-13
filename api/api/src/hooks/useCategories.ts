import { useQuery } from '@tanstack/react-query';
import { getCategories } from '../api';
import { useApp } from '../context/AppContext';
import { useMemo } from 'react';

export function useCategories(platform: string) {
    const { services: appServices } = useApp();

    const derivedFromServices = useMemo(() => {
        if (!platform) return [];
        if (platform === 'top') return ['Top Services'];
        const platformLower = platform.toLowerCase();
        const set = new Set<string>();
        for (const s of appServices) {
            if (s.category && s.category.toLowerCase().includes(platformLower)) {
                set.add(s.category);
            }
        }
        return Array.from(set);
    }, [appServices, platform]);

    return useQuery<string[]>({
        queryKey: ['categories', platform],
        queryFn: () => getCategories(platform),
        placeholderData: (prev) => (prev && prev.length > 0) ? prev : derivedFromServices,
        staleTime: 0,
        refetchOnMount: 'always',
    });
}
