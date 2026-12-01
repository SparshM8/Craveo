import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import '../../styles/profile.css';
import api from '../../lib/api';

const Profile = () => {
    const { id } = useParams();
    const [profile, setProfile] = useState(null);
    const [videos, setVideos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError('');
        api.get(`/api/food-partner/${id}`)
            .then((response) => {
                if (!active) return;
                setProfile(response.data.foodPartner);
                setVideos(response.data.foodPartner?.foodItems || []);
            })
            .catch((err) => {
                if (!active) return;
                setError(err.response?.data?.message || 'Could not load this food partner profile.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [id]);

    const initials = (profile?.name || 'CP').slice(0, 2).toUpperCase();

    return (
        <main className="profile-page">
            <div className="profile-nav">
                <Link to="/" className="profile-back-link">← Back to Craveo</Link>
                <Link to="/create-food" className="profile-upload-link">Upload reel +</Link>
            </div>

            {loading && <p className="profile-status">Loading kitchen profile…</p>}
            {error && <p className="profile-status profile-status--error" role="alert">{error}</p>}

            {!loading && !error && (
                <>
                    <section className="profile-header">
                        <div className="profile-meta">
                            <div className="profile-avatar profile-avatar--initials" aria-hidden="true">{initials}</div>
                            <div className="profile-info">
                                <h1 className="profile-pill profile-business" title="Business name">
                                    {profile?.name || 'Food Partner'}
                                </h1>
                                <p className="profile-pill profile-address" title="Address">
                                    {profile?.address || 'Lucknow'}
                                </p>
                            </div>
                        </div>

                        <div className="profile-stats" role="list" aria-label="Stats">
                            <div className="profile-stat" role="listitem">
                                <span className="profile-stat-label">total bites</span>
                                <span className="profile-stat-value">{profile?.totalMeals ?? videos.length}</span>
                            </div>
                            <div className="profile-stat" role="listitem">
                                <span className="profile-stat-label">likes & saves</span>
                                <span className="profile-stat-value">{profile?.customersServed ?? 0}</span>
                            </div>
                        </div>
                    </section>

                    <hr className="profile-sep" />

                    {videos.length > 0 ? (
                        <section className="profile-grid" aria-label="Videos">
                            {videos.map((v) => (
                                <div key={v._id || v.id} className="profile-grid-item">
                                    <video
                                        className="profile-grid-video"
                                        style={{ objectFit: 'cover', width: '100%', height: '100%' }}
                                        src={v.video}
                                        controls
                                        muted
                                        playsInline
                                        preload="metadata"
                                    />
                                </div>
                            ))}
                        </section>
                    ) : (
                        <p className="profile-status">No food reels published yet.</p>
                    )}
                </>
            )}
        </main>
    );
};

export default Profile;
