import { useEffect } from 'react';

/**
 * Freezes document.body and .scroll-wrapper overflow when a modal is mounted
 * to prevent background scrolling underneath portal modals.
 */
export function useModalLock() {
    useEffect(() => {
        const prevBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const wrapper = document.querySelector('.scroll-wrapper') as HTMLElement | null;
        let prevWrapperOverflow = '';
        if (wrapper) {
            prevWrapperOverflow = wrapper.style.overflow;
            wrapper.style.overflow = 'hidden';
        }

        return () => {
            document.body.style.overflow = prevBodyOverflow;
            if (wrapper) {
                wrapper.style.overflow = prevWrapperOverflow;
            }
        };
    }, []);
}
