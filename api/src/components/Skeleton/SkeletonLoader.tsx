import React from 'react';
import './SkeletonLoader.css';

export function BadgeSkeleton({ style }: { style?: React.CSSProperties }) {
    return <span className="skeleton-shimmer skeleton-badge" style={style} />;
}

export function TextSkeleton({ width = '60px', style }: { width?: string; style?: React.CSSProperties }) {
    return <span className="skeleton-shimmer skeleton-text" style={{ width, ...style }} />;
}

export function ModalCardSkeleton() {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '4px 0' }}>
            {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="skeleton-shimmer skeleton-modal-card" />
            ))}
        </div>
    );
}
