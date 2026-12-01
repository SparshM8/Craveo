import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { categories } from '../../lib/demoData';
import { lucknowRestaurants } from '../../lib/lucknowData';
import '../../styles/create-food.css';

const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

const CreateFood = () => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('Must try');
    const [price, setPrice] = useState('');
    const [restaurantSlug, setRestaurantSlug] = useState('lk-001');
    const [vegetarian, setVegetarian] = useState(true);
    const [videoFile, setVideoFile] = useState(null);
    const [videoURL, setVideoURL] = useState('');
    const [fileError, setFileError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef(null);

    const navigate = useNavigate();

    useEffect(() => {
        if (!videoFile) {
            setVideoURL('');
            return;
        }
        const url = URL.createObjectURL(videoFile);
        setVideoURL(url);
        return () => URL.revokeObjectURL(url);
    }, [videoFile]);

    const validateAndSetVideo = (file) => {
        if (!file) { setVideoFile(null); setFileError(''); return; }
        if (!file.type.startsWith('video/')) { setFileError('Please select a valid video file.'); return; }
        if (file.size > MAX_VIDEO_SIZE) { setFileError('Please choose a video smaller than 100MB.'); return; }
        setFileError('');
        setVideoFile(file);
    };

    const onFileChange = (e) => validateAndSetVideo(e.target.files?.[0]);

    const onDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        validateAndSetVideo(file);
    };

    const onDragOver = (e) => e.preventDefault();
    const openFileDialog = () => fileInputRef.current?.click();

    const onSubmit = async (e) => {
        e.preventDefault();
        if (isDisabled || isSubmitting) return;
        setIsSubmitting(true);
        setSubmitError('');

        const formData = new FormData();
        formData.append('name', name.trim());
        formData.append('description', description.trim());
        formData.append('category', category);
        formData.append('restaurantSlug', restaurantSlug);
        formData.append('vegetarian', String(vegetarian));
        if (price !== '' && Number(price) > 0) {
            formData.append('price', String(Number(price)));
        }
        formData.append('mama', videoFile);

        try {
            await api.post('/api/food', formData);
            navigate('/');
        } catch (error) {
            if (error.response?.status === 401) {
                setSubmitError('Your partner session has expired. Please sign in again.');
            } else {
                setSubmitError(error.response?.data?.message || 'Upload failed. Please try again.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const isDisabled = useMemo(() => !name.trim() || !videoFile, [name, videoFile]);

    return (
        <div className="create-food-page">
            <div className="create-food-card">
                <header className="create-food-header">
                    <div className="create-food-nav">
                        <Link to="/" className="btn-ghost">← Back to feed</Link>
                        <Link to="/food-partner/login" className="btn-ghost">Partner sign in</Link>
                    </div>
                    <h1 className="create-food-title">Share a bite</h1>
                    <p className="create-food-subtitle">Upload a short dish reel, tag its category & price, and publish directly to Craveo.</p>
                </header>

                <form className="create-food-form" onSubmit={onSubmit}>
                    <div className="field-group">
                        <label htmlFor="foodVideo">Food Video</label>
                        <input
                            id="foodVideo"
                            ref={fileInputRef}
                            className="file-input-hidden"
                            type="file"
                            accept="video/*"
                            onChange={onFileChange}
                        />

                        <div
                            className="file-dropzone"
                            role="button"
                            tabIndex={0}
                            onClick={openFileDialog}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFileDialog(); } }}
                            onDrop={onDrop}
                            onDragOver={onDragOver}
                        >
                            <div className="file-dropzone-inner">
                                <svg className="file-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M10.8 3.2a1 1 0 0 1 .4-.08h1.6a1 1 0 0 1 1 1v1.6h1.6a1 1 0 0 1 1 1v1.6h1.6a1 1 0 0 1 1 1v7.2a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6.4a1 1 0 0 1 1-1h1.6V3.2a1 1 0 0 1 1-1h1.6a1 1 0 0 1 .6.2z" stroke="currentColor" strokeWidth="1.5" />
                                    <path d="M9 12.75v-1.5c0-.62.67-1 1.2-.68l4.24 2.45c.53.3.53 1.05 0 1.35L10.2 16.82c-.53.31-1.2-.06-1.2-.68v-1.5" fill="currentColor" />
                                </svg>
                                <div className="file-dropzone-text">
                                    <strong>Tap to upload</strong> or drag and drop
                                </div>
                                <div className="file-hint">MP4, WebM, MOV • Up to ~100MB</div>
                            </div>
                        </div>

                        {fileError && <p className="error-text" role="alert">{fileError}</p>}

                        {videoFile && (
                            <div className="file-chip" aria-live="polite">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                                    <path d="M9 12.75v-1.5c0-.62.67-1 1.2-.68l4.24 2.45c.53.3.53 1.05 0 1.35L10.2 16.82c-.53.31-1.2-.06-1.2-.68v-1.5" />
                                </svg>
                                <span className="file-chip-name">{videoFile.name}</span>
                                <span className="file-chip-size">{(videoFile.size / 1024 / 1024).toFixed(1)} MB</span>
                                <div className="file-chip-actions">
                                    <button type="button" className="btn-ghost" onClick={openFileDialog}>Change</button>
                                    <button type="button" className="btn-ghost danger" onClick={() => { setVideoFile(null); setFileError(''); }}>Remove</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {videoURL && (
                        <div className="video-preview">
                            <video className="video-preview-el" src={videoURL} controls playsInline preload="metadata" />
                        </div>
                    )}

                    <div className="field-group">
                        <label htmlFor="foodName">Name</label>
                        <input
                            id="foodName"
                            type="text"
                            placeholder="e.g., Lucknowi Seekh Kebab Platter"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="create-food-row">
                        <div className="field-group">
                            <label htmlFor="foodCategory">Category</label>
                            <select id="foodCategory" value={category} onChange={(e) => setCategory(e.target.value)}>
                                {categories.filter((c) => c !== 'For you').map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field-group">
                            <label htmlFor="foodPrice">Price (₹)</label>
                            <input
                                id="foodPrice"
                                type="number"
                                min="0"
                                placeholder="e.g., 320"
                                value={price}
                                onChange={(e) => setPrice(e.target.value)}
                            />
                        </div>
                        <div className="field-group">
                            <label htmlFor="foodDiet">Dietary</label>
                            <select id="foodDiet" value={vegetarian ? 'veg' : 'nonveg'} onChange={(e) => setVegetarian(e.target.value === 'veg')}>
                                <option value="veg">Vegetarian</option>
                                <option value="nonveg">Non-Vegetarian</option>
                            </select>
                        </div>
                    </div>

                    <div className="field-group">
                        <label htmlFor="foodRestaurant">Restaurant Tag</label>
                        <select id="foodRestaurant" value={restaurantSlug} onChange={(e) => setRestaurantSlug(e.target.value)}>
                            {lucknowRestaurants.map((rest) => (
                                <option key={rest.id} value={rest.id}>{rest.name} ({rest.areaLabel})</option>
                            ))}
                        </select>
                    </div>

                    <div className="field-group">
                        <label htmlFor="foodDesc">Description</label>
                        <textarea
                            id="foodDesc"
                            rows={4}
                            placeholder="Write a short description: ingredients, taste, spice level, etc."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                        />
                    </div>

                    {submitError && <p className="error-text" role="alert">{submitError}</p>}

                    <div className="form-actions">
                        <button className="btn-primary" type="submit" disabled={isDisabled || isSubmitting}>
                            {isSubmitting ? 'Uploading bite…' : 'Share on Craveo'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateFood;
