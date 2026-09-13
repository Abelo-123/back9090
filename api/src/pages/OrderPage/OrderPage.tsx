import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { formatETB, getServiceRequirements } from '../../constants';
import { useApp } from '../../context/AppContext';
import { Section, Cell, Button } from '@telegram-apps/telegram-ui';
import { PlatformGrid } from '../../components/PlatformGrid/PlatformGrid';
import { CategoryModal } from '../../components/CategoryModal/CategoryModal';
import { ServiceModal } from '../../components/ServiceModal/ServiceModal';
import { NewsTicker } from '../../components/NewsTicker/NewsTicker';
import { hapticImpact, hapticNotification, getInitDataString, getTelegramBotId } from '../../helpers/telegram';
import { PhoneVerification } from '../../components/PhoneVerification/PhoneVerification';


export function OrderPage() {
    const appContext = useApp();
    const {
        user, refreshOrders,
        recommendedIds, selectedPlatform, selectedCategory, selectedService,
        setSelectedPlatform, setSelectedCategory, setSelectedService,
        showToast, discountPercent, holidayName, setBalance
    } = appContext;

    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [showServiceModal, setShowServiceModal] = useState(false);
    const [showVerifyModal, setShowVerifyModal] = useState(false);
    
    const [link, setLink] = useState('');
    const [quantity, setQuantity] = useState('');
    const [comments, setComments] = useState('');
    const [answerNumber, setAnswerNumber] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isFirstOrder, setIsFirstOrder] = useState(!localStorage.getItem('hasPlacedOrder'));

    const orderContainerRef = useRef<HTMLDivElement>(null);

    const reqs = useMemo(() => {
        return getServiceRequirements(selectedService, selectedPlatform || 'other');
    }, [selectedService, selectedPlatform]);

    const showComments = reqs.mode === 'comments' || reqs.mode === 'hashtags';
    const showCommentOwner = reqs.mode === 'comment_owner';
    const showPoll = reqs.mode === 'poll';
    const showPackage = reqs.mode === 'package';
    const showQuantity = !showPackage && !showComments;

    useEffect(() => {
        setLink('');
        setQuantity(selectedService?.type === 'Package' ? (selectedService.min?.toString() || '') : '');
        setComments('');
        setAnswerNumber('');
    }, [selectedService]);

    const effectiveQuantity = useMemo(() => {
        if (!selectedService) return 0;
        if (selectedService.type === 'Package') return selectedService.min;
        if (showComments) {
            return comments.split('\n').filter(l => l.trim()).length;
        }
        return parseInt(quantity, 10) || 0;
    }, [selectedService, quantity, comments, showComments]);

    const originalCharge = useMemo(() => {
        if (!selectedService || effectiveQuantity <= 0) return 0;
        return (effectiveQuantity / 1000) * selectedService.rate;
    }, [selectedService, effectiveQuantity]);

    const totalCharge = useMemo(() => {
        if (!selectedService || effectiveQuantity <= 0) return 0;
        const original = (effectiveQuantity / 1000) * selectedService.rate;
        return discountPercent > 0 ? original * (1 - (discountPercent / 100)) : original;
    }, [selectedService, effectiveQuantity, discountPercent]);





    const handlePlaceOrder = async () => {
        // 1. Selection Security
        if (!selectedPlatform) {
            showToast('error', 'Action Required: Select a platform first');
            return hapticNotification('error');
        }
        if (!selectedCategory) {
            showToast('error', 'Action Required: Select a category first');
            return hapticNotification('error');
        }
        if (!selectedService) {
            showToast('error', 'Action Required: Select a service first');
            return hapticNotification('error');
        }

        // 2. Input Security
        const q = effectiveQuantity;
        
        if (!link.trim()) {
            showToast('error', 'Missing Link: Please enter the link or username for this order.');
            return hapticNotification('error');
        }

        if (showComments && q === 0) {
            showToast('error', 'Missing Comments: Please enter at least one comment line.');
            return hapticNotification('error');
        }

        if (showCommentOwner && !comments.trim()) {
            showToast('error', 'Missing Username: Please enter the username of the comment owner.');
            return hapticNotification('error');
        }

        if (showPoll && (!answerNumber || isNaN(parseInt(answerNumber, 10)))) {
            showToast('error', 'Missing Poll Option: Please enter the answer number.');
            return hapticNotification('error');
        }

        if (showQuantity && (!quantity || isNaN(q))) {
            showToast('error', 'Missing Quantity: Please specify how many interactions you want to order.');
            return hapticNotification('error');
        }
        if (q < selectedService.min) {
            showToast('error', `Quantity Too Low: The minimum order requirement for this service is ${selectedService.min}.`);
            return hapticNotification('error');
        }
        if (q > selectedService.max) {
            showToast('error', `Quantity Exceeds Limit: The maximum order limit for this service is ${selectedService.max.toLocaleString()}.`);
            return hapticNotification('error');
        }
        if (showQuantity && q % 10 !== 0) {
            showToast('error', 'Invalid Quantity: The quantity must be a multiple of 10.');
            return hapticNotification('error');
        }

        // 3. Financial Security
        if (totalCharge > (user?.balance || 0)) {
            showToast('error', 'Action Required: Insufficient balance. Please deposit funds.');
            return hapticNotification('error');
        }

        setIsSubmitting(true);
        hapticImpact('medium');

        try {
            const initData = await getInitDataString();
            const botId = getTelegramBotId();
            const res = await fetch(`${import.meta.env.VITE_NODE_API_URL || 'https://paxyoback.infinityfreeapp.com'}/orders/place`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    service: (selectedService as any).service || (selectedService as any).id,
                    link: link.trim(),
                    quantity: q,
                    initData,
                    ...(botId ? { bot_id: botId } : {}),
                    comments: (showComments || showCommentOwner) && comments.trim() ? comments.trim() : undefined,
                    answer_number: showPoll && answerNumber ? parseInt(answerNumber, 10) : undefined,
                })
            });
            const data = await res.json();

            if (data.success) {
                hapticNotification('success');
                showToast('success', 'Order placed successfully!');
                
                if (data.new_balance !== undefined) {
                    setBalance(data.new_balance);
                }
                
                if (isFirstOrder) {
                    localStorage.setItem('pulseHistoryTab', 'true');
                    window.dispatchEvent(new Event('pulseHistoryTab'));
                }

                localStorage.setItem('hasPlacedOrder', 'true');
                setIsFirstOrder(false);
                setLink('');
                setQuantity('');
                setComments('');
                setAnswerNumber('');
                setSelectedService(null);
                
                if ('refreshUser' in appContext && typeof (appContext as any).refreshUser === 'function') {
                    (appContext as any).refreshUser();
                }
                refreshOrders();
            } else {
                hapticNotification('error');
                showToast('error', data.error || 'Failed to place order');
            }
        } catch (e) {
            hapticNotification('error');
            showToast('error', 'Connection failed. Please check your internet.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePlatformSelect = useCallback((platform: typeof selectedPlatform) => {
        setSelectedPlatform(platform);
        setSelectedService(null);
        if (platform === 'top') {
            setSelectedCategory('Top Services');
            setShowServiceModal(true);
        } else {
            setSelectedCategory(null);
            setShowCategoryModal(true);
        }
    }, [setSelectedPlatform, setSelectedCategory, setSelectedService]);

    const handleCategorySelect = useCallback((category: string) => {
        setSelectedCategory(category);
        setSelectedService(null);
        setShowCategoryModal(false);
        setShowServiceModal(true);
    }, [setSelectedCategory, setSelectedService]);

    const handleServiceSelect = useCallback((service: typeof selectedService) => {
        setSelectedService(service);
        setShowServiceModal(false);
        setTimeout(() => {
            if (orderContainerRef.current) {
                orderContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                window.scrollBy({ top: 300, behavior: 'smooth' });
            }
        }, 150);
    }, [setSelectedService]);

    return (
        <div className="order-page-wrapper">
            <NewsTicker />
            
            {/* ─── Active Holiday Discount Hero Banner ─── */}
            {(discountPercent > 0 || holidayName) && (
                <div style={{
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.35), rgba(168, 85, 247, 0.3), rgba(236, 72, 153, 0.25))',
                    border: '1px solid rgba(168, 85, 247, 0.5)',
                    borderRadius: '16px',
                    padding: '18px 20px',
                    margin: '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: '0 8px 32px rgba(99, 102, 241, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.25)',
                    backdropFilter: 'blur(10px)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                            <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '14px',
                                background: 'linear-gradient(135deg, #6366f1, #a855f7)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '26px',
                                boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)',
                                flexShrink: 0
                            }}>🎉</div>
                            <div>
                                <div style={{ fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#c084fc' }}>
                                    CURRENTLY ACTIVE PROMOTION
                                </div>
                                <h3 style={{ fontSize: '17px', fontWeight: '800', margin: '2px 0 0 0', color: '#ffffff', lineHeight: 1.2 }}>
                                    {holidayName || 'Special Holiday Discount'}
                                </h3>
                            </div>
                        </div>

                        {discountPercent > 0 && (
                            <div style={{
                                background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                color: '#ffffff',
                                padding: '6px 14px',
                                borderRadius: '12px',
                                fontSize: '15px',
                                fontWeight: '900',
                                boxShadow: '0 4px 14px rgba(34, 197, 94, 0.35)',
                                whiteSpace: 'nowrap',
                                flexShrink: 0
                            }}>
                                🔥 {discountPercent}% OFF
                            </div>
                        )}
                    </div>

                    <div style={{ fontSize: '12.5px', color: 'rgba(255, 255, 255, 0.85)', lineHeight: '1.4', background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>✨</span>
                        <span>Promotional prices are automatically discounted across all services below!</span>
                    </div>
                </div>
            )}

            {/* ─── Phone Verification Banner ─── */}
            {!user?.phone_verified && (
                <div style={{
                    background: 'rgba(124, 92, 252, 0.1)',
                    border: '1px solid rgba(124, 92, 252, 0.2)',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    margin: '12px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    alignItems: 'center',
                    textAlign: 'center'
                }}>
                    <span style={{ fontSize: '13px', color: 'var(--tg-theme-text-color)', lineHeight: '1.4' }}>
                        Verify your phone number to unlock additional benefits and improve account security
                    </span>
                    <button
                        onClick={() => {
                            import('../../helpers/telegram').then(m => m.hapticSelection());
                            setShowVerifyModal(true);
                        }}
                        style={{
                            background: 'var(--accent-primary, #7c5cfc)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 16px',
                            fontWeight: 'bold',
                            fontSize: '12px',
                            cursor: 'pointer',
                            width: 'fit-content'
                        }}
                    >
                        Verify Now
                    </button>
                </div>
            )}

            {/* ─── Phone Verification Modal ─── */}
            {showVerifyModal && !user?.phone_verified && (
                <div style={{
                    position: 'fixed',
                    top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0, 0, 0, 0.65)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 9999,
                    padding: '16px'
                }}>
                    <div style={{
                        background: 'var(--tg-theme-bg-color, #1c1c2e)',
                        padding: '24px 20px',
                        borderRadius: '16px',
                        width: '90%',
                        maxWidth: '460px',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.35)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        position: 'relative'
                    }}>
                        <button
                            onClick={() => setShowVerifyModal(false)}
                            style={{
                                position: 'absolute',
                                top: '12px',
                                right: '12px',
                                background: 'transparent',
                                border: 'none',
                                color: 'var(--tg-theme-hint-color, #8b8baf)',
                                fontSize: '18px',
                                cursor: 'pointer',
                                padding: '4px'
                            }}
                        >
                            ✕
                        </button>
                        <div style={{ marginTop: '10px' }}>
                            <PhoneVerification />
                        </div>
                    </div>
                </div>
            )}

            <PlatformGrid
                selectedPlatform={selectedPlatform}
                onSelect={handlePlatformSelect}
            />

            <Section className="selection-section">
                <Cell
                    subtitle={selectedCategory || 'Select a category'}
                    onClick={() => {
                        if (selectedPlatform) {
                            setShowCategoryModal(true);
                        } else {
                            showToast('error', 'Please select a social media platform first (e.g. TikTok, Telegram).');
                            import('../../helpers/telegram').then(m => m.hapticNotification('error'));
                        }
                    }}
                    after={selectedCategory 
                        ? <span style={{color: 'var(--color-success)', fontWeight: 'bold'}}>✓</span> 
                        : <span style={{ color: 'var(--tg-theme-hint-color)' }}>{'>'}</span>
                    }
                >
                    <span style={{ fontWeight: selectedCategory ? 600 : 400 }}>Category</span>
                </Cell>
                
                <div style={{ height: '0.5px', background: 'var(--tg-theme-section-separator-color)', marginLeft: '16px' }} />

                <Cell
                    subtitle={selectedService?.name || 'Select a service'}
                    style={{ opacity: selectedCategory ? 1 : 0.4, transition: 'opacity 0.2s' }}
                    onClick={() => {
                        if (selectedCategory) setShowServiceModal(true);
                    }}
                    after={selectedService 
                        ? <span style={{color: 'var(--color-success)', fontWeight: 'bold'}}>✓</span> 
                        : <span style={{ color: 'var(--tg-theme-hint-color)' }}>{'>'}</span>
                    }
                >
                    <span style={{ fontWeight: selectedService ? 600 : 400 }}>Service</span>
                </Cell>
            </Section>

            {selectedService && (
                <div className="inline-order-container" ref={orderContainerRef}>
                    <div className="order-details-card">
                        <div className="order-details-card__title">
                            <span className="order-details-card__id">#{(selectedService as any).service || (selectedService as any).id}</span>
                            {selectedService.name}
                        </div>
                        <div className="order-details-card__row">
                            <span>Min Order</span>
                            <span className="bold">{selectedService.min}</span>
                        </div>
                        <div className="order-details-card__row">
                            <span>Max Order</span>
                            <span className="bold">{selectedService.max.toLocaleString()}</span>
                        </div>
                        <div className="order-details-card__row">
                            <span>Rate per 1000</span>
                            <div style={{ textAlign: 'right' }}>
                                {discountPercent > 0 ? (
                                    <>
                                        <span style={{ textDecoration: 'line-through', opacity: 0.5, fontSize: '12px', marginRight: '6px' }}>
                                            {formatETB(selectedService.rate)}
                                        </span>
                                        <span className="bold highlight" style={{ color: '#00d68f', fontSize: '15px' }}>
                                            {formatETB(selectedService.rate * (1 - discountPercent / 100))}
                                        </span>
                                        <span style={{
                                            display: 'inline-block',
                                            marginLeft: '6px',
                                            background: 'rgba(34, 197, 94, 0.15)',
                                            color: '#4ade80',
                                            fontSize: '10px',
                                            padding: '1px 6px',
                                            borderRadius: '4px',
                                            fontWeight: 'bold'
                                        }}>
                                            {discountPercent}% OFF
                                        </span>
                                    </>
                                ) : (
                                    <span className="bold highlight">
                                        {formatETB(selectedService.rate)}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="order-input-group">
                        <label>{reqs.labelLink}</label>
                        <input 
                            type="text" 
                            placeholder={reqs.placeholderLink} 
                            value={link} 
                            onChange={(e) => setLink(e.target.value)} 
                            className="order-custom-input"
                        />
                    </div>

                    {showComments && (
                        <div className="order-input-group">
                            <label>{reqs.labelExtra || 'Comments (One per line)'} • <span style={{ color: 'var(--color-accent)' }}>{effectiveQuantity} entered</span></label>
                            <textarea 
                                placeholder={reqs.placeholderExtra || "Enter comments here...\nGood post!\nAmazing!\nLove this!"}
                                value={comments} 
                                onChange={(e) => setComments(e.target.value)} 
                                rows={5}
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', background: 'var(--tg-theme-secondary-bg-color, #252542)', color: 'var(--tg-theme-text-color)', border: '1px solid var(--border-input, rgba(255,255,255,0.1))', outline: 'none', fontSize: '14px', resize: 'vertical' }}
                            />
                            <div style={{ fontSize: '12px', color: 'var(--tg-theme-hint-color)', marginTop: '4px' }}>
                                Min: {selectedService.min} • Max: {selectedService.max} lines
                            </div>
                        </div>
                    )}

                    {showCommentOwner && (
                        <div className="order-input-group">
                            <label>{reqs.labelExtra || 'Username of the Comment Owner'}</label>
                            <input 
                                type="text" 
                                placeholder={reqs.placeholderExtra || "e.g. @username or username"} 
                                value={comments} 
                                onChange={(e) => setComments(e.target.value)} 
                                className="order-custom-input"
                            />
                        </div>
                    )}

                    {showPoll && (
                        <div className="order-input-group">
                            <label>{reqs.labelExtra || 'Poll Option / Answer Number'}</label>
                            <input 
                                type="number" 
                                placeholder={reqs.placeholderExtra || "e.g. 1 (for first option), 2 (for second option)"} 
                                value={answerNumber} 
                                onChange={(e) => setAnswerNumber(e.target.value.replace(/\D/g, ''))} 
                                className="order-custom-input"
                            />
                        </div>
                    )}

                    {showPackage && (
                        <div className="order-input-group">
                            <label>Quantity</label>
                            <div style={{ padding: '12px', background: 'rgba(0,214,143,0.1)', color: 'var(--color-success)', borderRadius: '8px', fontWeight: 600, fontSize: '14px' }}>
                                📦 Fixed Package Quantity: {selectedService.min}
                            </div>
                        </div>
                    )}

                    {showQuantity && (
                        <div className="order-input-group">
                            <label>Quantity</label>
                            <input 
                                type="number" 
                                inputMode="numeric"
                                placeholder={`${selectedService.min} - ${selectedService.max}`} 
                                value={quantity} 
                                onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))} 
                                className="order-custom-input"
                            />
                        </div>
                    )}


                    <div className="order-total-card">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span>Total Charge</span>
                            {discountPercent > 0 && originalCharge > 0 && (
                                <span style={{ fontSize: '11px', color: '#4ade80', fontWeight: 'bold' }}>
                                    🎉 Saved {Number(originalCharge - totalCharge).toFixed(2)} ETB ({discountPercent}% OFF)
                                </span>
                            )}
                        </div>
                        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                            {discountPercent > 0 && originalCharge > 0 && (
                                <span style={{ textDecoration: 'line-through', opacity: 0.5, fontSize: '12px', color: 'var(--tg-theme-text-color)' }}>
                                    {Number(originalCharge).toFixed(2)} ETB
                                </span>
                            )}
                            <span className="order-total-card__amount">
                                {Number(totalCharge).toFixed(4)} ETB
                            </span>
                        </div>
                    </div>

                    <Button
                        size="l"
                        stretched
                        loading={isSubmitting}
                        disabled={isSubmitting}
                        className={isFirstOrder ? 'order-btn-pulse' : ''}
                        style={{ 
                            background: 'var(--tg-theme-button-color)',
                            color: 'var(--tg-theme-button-text-color)',
                            fontWeight: 700,
                            borderRadius: '12px',
                            marginTop: '8px',
                            padding: '16px'
                        }}
                        onClick={handlePlaceOrder}
                    >
                        {isSubmitting ? 'Processing...' : `Place Order`}
                    </Button>
                </div>
            )}



            {/* ─── Modals ─── */}
            {showCategoryModal && selectedPlatform && (
                <CategoryModal
                    platform={selectedPlatform}
                    onSelect={handleCategorySelect}
                    onClose={() => setShowCategoryModal(false)}
                />
            )}

            {showServiceModal && selectedCategory && (
                <ServiceModal
                    category={selectedCategory}
                    recommendedIds={recommendedIds}
                    onSelect={handleServiceSelect}
                    onClose={() => setShowServiceModal(false)}
                />
            )}
        </div>
    );
}