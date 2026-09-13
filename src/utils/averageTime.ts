import type { Service } from '../types';

/**
 * Derives smart category/keyword fallback estimated completion times
 * when a specific service ID has no explicit average_time recorded.
 */
export function getSmartCategoryFallback(category = '', name = ''): string {
    const combined = `${category} ${name}`.toLowerCase();

    if (
        combined.includes('like') ||
        combined.includes('view') ||
        combined.includes('reel') ||
        combined.includes('story') ||
        combined.includes('impression') ||
        combined.includes('reaction') ||
        combined.includes('share')
    ) {
        return 'Instant - 1 hour';
    }
    if (
        combined.includes('follower') ||
        combined.includes('subscriber') ||
        combined.includes('member') ||
        combined.includes('group') ||
        combined.includes('channel')
    ) {
        return '1 - 24 hours';
    }
    if (
        combined.includes('comment') ||
        combined.includes('review') ||
        combined.includes('mention') ||
        combined.includes('custom')
    ) {
        return '2 - 12 hours';
    }
    if (combined.includes('poll') || combined.includes('vote')) {
        return '0 - 6 hours';
    }
    return '0 - 24 hours';
}

/**
 * Resolves the display average_time for a given service object.
 * Hierarchy:
 * 1. Live SWR cache lookup by service ID (numeric or string)
 * 2. Service object property (`service.average_time` or `service.averageTime`)
 * 3. Smart Category / Keyword fallback
 */
export function getServiceAverageTime(
    service: Partial<Service> & { id?: number; service?: number; averageTime?: string; average_time?: string },
    avgTimesMap: Record<string, string> = {}
): string {
    if (!service) return '0 - 24 hours';

    const idKey = String(service.service || service.id || '');
    if (idKey && avgTimesMap[idKey] && avgTimesMap[idKey].trim()) {
        return avgTimesMap[idKey].trim();
    }

    const propVal = (service.average_time || service.averageTime || '').trim();
    if (propVal && propVal.toLowerCase() !== 'not specified' && propVal.toLowerCase() !== 'n/a') {
        return propVal;
    }

    return getSmartCategoryFallback(service.category || '', service.name || '');
}
