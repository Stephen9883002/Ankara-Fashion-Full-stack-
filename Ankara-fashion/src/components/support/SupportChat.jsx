import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../../config';
import './support-chat.css';

const STORAGE_KEY = 'ankaraSupportChat';
const WELCOME_MESSAGE = {
	role: 'assistant',
	content: 'Hi there! Welcome to Ankara Fashion. How can I help you today?',
};

function isValidImageUrl(url) {
	try {
		const u = new URL(url);
		return u.protocol === 'https:';
	} catch {
		return false;
	}
}

function SupportChat() {
	const [isOpen, setIsOpen] = useState(false);
	const [messages, setMessages] = useState([]);
	const [input, setInput] = useState('');
	const [isSending, setIsSending] = useState(false);
	const [escalated, setEscalated] = useState(false);
	const [imageUrl, setImageUrl] = useState('');
	const [showImageInput, setShowImageInput] = useState(false);
	const [error, setError] = useState('');
	const messagesEndRef = useRef(null);
	const sessionKeyRef = useRef('');

	// Load saved chat + session once
	useEffect(() => {
		if (!sessionKeyRef.current) {
			sessionKeyRef.current = 'sc-' + Math.random().toString(36).slice(2, 14);
		}
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				const parsed = JSON.parse(saved);
				if (Array.isArray(parsed.messages)) setMessages(parsed.messages);
				if (parsed.sessionKey) sessionKeyRef.current = parsed.sessionKey;
				// if (parsed.escalated === true) setEscalated(true);
			}
		} catch {
			// Corrupt storage: start fresh
		}
	}, []);

	// Persist chat state
	useEffect(() => {
		try {
			localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({
					messages: messages.slice(-30),
					sessionKey: sessionKeyRef.current,
					// escalated,
				}),
			);
		} catch {
			// Storage full or blocked: chat still works in memory
		}
	}, [messages]);

	// Auto-scroll
	useEffect(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages, isOpen]);

	// Welcome message on first open
	useEffect(() => {
		if (isOpen) {
			setMessages((prev) => (prev.length === 0 ? [WELCOME_MESSAGE] : prev));
		}
	}, [isOpen]);

	async function handleSend(e) {
		e.preventDefault();
		const trimmed = input.trim();
		if (!trimmed || isSending) return;

		if (imageUrl && !isValidImageUrl(imageUrl)) {
			setError('Image link must start with https://');
			return;
		}

		setError('');
		setInput('');
		setIsSending(true);

		const userMessage = { role: 'user', content: trimmed };
		const newMessages = [...messages, userMessage];
		setMessages(newMessages);

		// Only the last 20 turns, excluding the message we're sending now
		const history = newMessages
			.slice(-21, -1)
			.map((m) => ({ role: m.role, content: m.content }));

		try {
			const res = await fetch(`${API_URL}/support/chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					message: trimmed,
					history,
					imageUrl: imageUrl || undefined,
					sessionKey: sessionKeyRef.current,
				}),
			});

			const data = await res.json().catch(() => ({}));

			if (!res.ok) {
				setError(data.error || 'Could not send message. Please try again.');
				setInput(trimmed); // give the text back so the user doesn't retype
				setMessages(messages);
				return;
			}

			setMessages((prev) => [
				...prev,
				{ role: 'assistant', content: data.reply },
			]);

			if (data.escalated) setEscalated(true);

			setImageUrl('');
			setShowImageInput(false);
		} catch (err) {
			console.error('Chat error:', err);
			setError('Could not reach server. Please check your connection.');
			setInput(trimmed);
			setMessages(messages);
		} finally {
			setIsSending(false);
		}
	}

	return (
		<>
			{!isOpen && (
				<button
					className="sc-bubble"
					type="button"
					aria-label="Open support chat"
					onClick={() => setIsOpen(true)}
				>
					<span className="sc-bubble-title">Support</span>
					<span className="sc-bubble-icon">
						<svg
							width="24"
							height="24"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<path d="M3 18v-6a9 9 0 0 1 18 0v6" />
							<path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
						</svg>
					</span>
				</button>
			)}
			{isOpen && (
				<div className="sc-panel" role="dialog" aria-label="Support chat">
					<header className="sc-header">
						<div className="sc-header-left">
							<div className="sc-avatar">
								<svg
									width="16"
									height="16"
									viewBox="0 0 24 24"
									fill="currentColor"
								>
									<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z" />
								</svg>
							</div>
							<div>
								<div className="sc-title">Stephen</div>
								<div className="sc-subtitle">Ankara Fashion Support</div>
							</div>
						</div>
						<button
							className="sc-close"
							type="button"
							aria-label="Close"
							onClick={() => setIsOpen(false)}
						>
							&times;
						</button>
					</header>

					<div className="sc-body" aria-live="polite">
						{messages.map((m, i) => (
							<div
								key={i}
								className={`sc-msg ${m.role === 'user' ? 'sc-msg-user' : 'sc-msg-ai'}`}
							>
								<div className="sc-msg-bubble">{m.content}</div>
							</div>
						))}
						{isSending && (
							<div className="sc-msg sc-msg-ai">
								<div className="sc-msg-bubble sc-typing">
									<span></span>
									<span></span>
									<span></span>
								</div>
							</div>
						)}
						<div ref={messagesEndRef} />
					</div>

					{escalated && (
						<div className="sc-escalated">
							Our support agent has been notified and will reply shortly, or
							call +2347019518494 for refund purpose only
						</div>
					)}

					{error && <div className="sc-error">{error}</div>}

					{showImageInput && (
						<div className="sc-image-row">
							<input
								type="url"
								className="sc-image-input"
								placeholder="Paste image URL (https://...)"
								value={imageUrl}
								onChange={(e) => setImageUrl(e.target.value)}
							/>
							<button
								type="button"
								className="sc-image-cancel"
								aria-label="Remove image"
								onClick={() => {
									setImageUrl('');
									setShowImageInput(false);
								}}
							>
								×
							</button>
						</div>
					)}

					<form className="sc-input-row" onSubmit={handleSend}>
						<button
							type="button"
							className="sc-attach"
							aria-label="Attach image"
							onClick={() => setShowImageInput((v) => !v)}
						>
							📎
						</button>
						<input
							type="text"
							className="sc-input"
							placeholder="Type your message…"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							maxLength={2000}
							disabled={isSending}
						/>
						<button
							type="submit"
							className="sc-send"
							disabled={isSending || !input.trim()}
							aria-label="Send message"
						>
							{isSending ? '…' : 'Send'}
						</button>
					</form>
				</div>
			)}
		</>
	);
}

export default SupportChat;
