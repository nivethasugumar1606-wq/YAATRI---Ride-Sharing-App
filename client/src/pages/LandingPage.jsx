import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  MapPin, Navigation, Shield, Users, Sparkles, ArrowRight, ChevronDown,
  Leaf, Clock, Star, CheckCircle2,
} from 'lucide-react';
import { useRide } from '../context/RideContext';
import { useLanguage } from '../context/LanguageContext';
import { VEHICLES } from '../data/vehicles';
import { HOW_IT_WORKS, WHY_CHOOSE, TESTIMONIALS, FAQS } from '../data/content';
import WeatherWidget from '../components/WeatherWidget';

export default function LandingPage() {
  const { rideState, setPickupByName, setDestByName, allAreas, weather, setSosModalOpen } = useRide();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="container" style={{ paddingBottom: 32 }}>
      {/* Hero Section */}
      <motion.section
        className="hero-wrap"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="hero-grid">
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="pill" style={{ background: 'rgba(255,255,255,0.88)', color: '#171717' }}>
                <MapPin size={13} color="#E87519" /> Coimbatore • Live Smart Mobility
              </span>
              <span className="pill" style={{ background: '#171717', color: '#fff' }}>
                <Sparkles size={12} color="#F28B24" /> AI Co-Rider Matching
              </span>
            </div>

            <h1 className="hero-title">{t('heroTitle')}</h1>
            <p className="hero-subtitle">{t('heroSubtitle')}</p>

            <div style={{ display: 'flex', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
              <Link to="/book" className="btn btn-primary btn-lg">
                {t('bookYourRide')} <ArrowRight size={18} />
              </Link>
              <Link to="/matching" className="btn btn-outline btn-lg" style={{ background: 'rgba(255,255,255,0.9)' }}>
                {t('exploreSmartTravel')}
              </Link>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 22 }}>
              <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: 16, padding: '10px 12px' }}>
                <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>7 Types</div>
                <div style={{ fontSize: '0.76rem', color: '#4A3B2D' }}>Auto, Car, SUV, EV & more</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: 16, padding: '10px 12px' }}>
                <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>Up to 34%</div>
                <div style={{ fontSize: '0.76rem', color: '#4A3B2D' }}>Est. shared-ride savings</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: 16, padding: '10px 12px' }}>
                <div style={{ fontWeight: 800, fontSize: '1.25rem' }}>3-Contact</div>
                <div style={{ fontSize: '0.76rem', color: '#4A3B2D' }}>Safety & SOS workflow</div>
              </div>
            </div>
          </div>

          <div>
            <div className="hero-image-card">
              <img src="/images/hero-mobility.jpg" alt="Modern electric SUV and auto-rickshaw in warm golden hour light" />
              <div className="hero-float-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1.6rem' }}>{weather?.emoji || '⛅'}</span>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>
                      {weather ? `${Math.round(weather.temperatureC)}°C • ${weather.condition}` : 'Coimbatore Weather'}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-2)' }}>
                      {weather?.recommendation ? weather.recommendation.slice(0, 62) + '...' : 'Live smart weather advisory'}
                    </div>
                  </div>
                </div>
                <span className="pill pill-success" style={{ flexShrink: 0 }}><span className="pulse-dot" /> Active</span>
              </div>
            </div>
          </div>
        </div>

        {/* Attractive Quick Booking Search Interface */}
        <div className="hero-search-card">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto auto', gap: 12, alignItems: 'end' }} className="hero-search-grid">
            <div className="field">
              <label>{t('pickup')}</label>
              <select className="select" value={rideState.pickupArea} onChange={(e) => setPickupByName(e.target.value)}>
                {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>{t('destination')}</label>
              <select className="select" value={rideState.destArea} onChange={(e) => setDestByName(e.target.value)}>
                {allAreas.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </select>
            </div>
            <button className="btn btn-peach" onClick={() => navigate('/matching')}>
              <Users size={16} /> Co-Riders
            </button>
            <button className="btn btn-primary" onClick={() => navigate('/book')}>
              <Navigation size={16} /> Find Rides
            </button>
          </div>
          <style>{`
            @media (max-width: 900px) {
              .hero-search-grid { grid-template-columns: 1fr !important; }
            }
          `}</style>
        </div>
      </motion.section>

      {/* Permanently visible live weather widget */}
      <div style={{ marginTop: 18 }}>
        <WeatherWidget compact />
      </div>

      {/* How Yaatri Works */}
      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill pill-orange" style={{ marginBottom: 8 }}>Simple 4-Step Flow</span>
            <h2 className="section-title">How Yaatri Works</h2>
            <p className="section-sub">From choosing your seat count to live Socket.IO tracking and post-ride rewards.</p>
          </div>
          <Link to="/book" className="btn btn-outline">Start Booking <ArrowRight size={15} /></Link>
        </div>
        <div className="grid-4">
          {HOW_IT_WORKS.map((item) => (
            <div key={item.step} className="card">
              <span style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 800, fontSize: '1.6rem', color: 'var(--orange)' }}>{item.step}</span>
              <h3 style={{ fontSize: '1.08rem', marginTop: 8 }}>{item.title}</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', marginTop: 6 }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Our Ride Services */}
      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill pill-muted" style={{ marginBottom: 8 }}>Fleet Options</span>
            <h2 className="section-title">Our Ride Services</h2>
            <p className="section-sub">Every vehicle card shows real capacity, eco rating, and estimated Coimbatore arrival time.</p>
          </div>
          <Link to="/available" className="btn btn-outline">View Availability</Link>
        </div>
        <div className="vehicle-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {VEHICLES.map((v) => (
            <div key={v.id} className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="vehicle-img-wrap">
                <img src={v.image} alt={v.name} loading="lazy" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1.08rem' }}>{v.name}</h3>
                <span className="pill pill-orange">{v.capacity} {v.capacity === 1 ? 'seat' : 'seats'}</span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>{v.tagline}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', marginTop: 'auto' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--success)', fontWeight: 600 }}><Leaf size={13} /> {v.ecoRating}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-2)' }}><Clock size={13} /> ~{v.etaMin} min</span>
              </div>
              <Link to={`/book?vehicle=${v.id}`} className="btn btn-primary btn-sm btn-full">Select {v.name}</Link>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Yaatri */}
      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill pill-orange" style={{ marginBottom: 8 }}>Built Differently</span>
            <h2 className="section-title">Why Choose Yaatri</h2>
            <p className="section-sub">A full-stack safety-first mobility ecosystem, not a generic cab template.</p>
          </div>
        </div>
        <div className="grid-3">
          {WHY_CHOOSE.map((w) => (
            <div key={w.title} className="card">
              <div style={{ width: 38, height: 38, borderRadius: 12, background: 'var(--peach)', color: 'var(--orange-deep)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
                <CheckCircle2 size={20} />
              </div>
              <h3 style={{ fontSize: '1.05rem' }}>{w.title}</h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', marginTop: 6 }}>{w.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Smart Co-Rider Matching Spotlight */}
      <section className="section">
        <div className="card card-peach" style={{ padding: 30 }}>
          <div className="grid-2" style={{ alignItems: 'center', gap: 24 }}>
            <div>
              <span className="pill pill-dark" style={{ marginBottom: 10 }}><Sparkles size={12} color="#F28B24" /> AI Smart Matching</span>
              <h2 className="section-title">Smart Co-Rider Matching</h2>
              <p style={{ color: '#4A3C30', marginTop: 10, fontSize: '0.98rem' }}>
                Stop paying full solo fare when neighbours are headed down Avinashi Road or toward Saravanampatti. We calculate route heading, pickup proximity, and detour ratio—showing only privacy-safe initials until booking confirmation.
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <Link to="/matching" className="btn btn-primary">{t('findCoRidersAndBook')}</Link>
                <Link to="/book" className="btn btn-outline">Estimate My Fare</Link>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { initials: 'PR', route: 'Gandhipuram → Airport', score: '94% Match', save: 'Save ~₹88' },
                { initials: 'DM', route: 'RS Puram → Saravanampatti', score: '89% Match', save: 'Save ~₹76' },
                { initials: 'AS', route: 'Railway Station → Peelamedu', score: '84% Match', save: 'Save ~₹52' },
              ].map((m) => (
                <div key={m.initials} className="card card-tight" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: '#171717', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                      {m.initials}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{m.route}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Privacy-safe profile • Sample corridor</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="pill pill-success">{m.score}</span>
                    <div style={{ fontSize: '0.76rem', color: 'var(--orange-deep)', fontWeight: 700, marginTop: 3 }}>{m.save}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Safety Features */}
      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill pill-danger" style={{ marginBottom: 8 }}><Shield size={12} /> Passenger Protection</span>
            <h2 className="section-title">Safety Features</h2>
            <p className="section-sub">Honest, transparent safety tools built into every step of your trip.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/safety" className="btn btn-outline">Open Safety Centre</Link>
            <button className="btn btn-sos" onClick={() => setSosModalOpen(true)}><Shield size={15} /> Test SOS Flow</button>
          </div>
        </div>
        <div className="grid-3">
          <div className="card">
            <h3 style={{ fontSize: '1.04rem' }}>3 Required Emergency Contacts</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', marginTop: 6 }}>Store and validate up to 3 Indian mobile numbers with live-location sharing consent toggled ON by default.</p>
          </div>
          <div className="card">
            <h3 style={{ fontSize: '1.04rem' }}>Secure Token Tracking URLs</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', marginTop: 6 }}>Every ride generates an unguessable tracking link shared only with your chosen recipients via share sheet or clipboard.</p>
          </div>
          <div className="card">
            <h3 style={{ fontSize: '1.04rem' }}>One-Tap SOS Preparation</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-2)', marginTop: 6 }}>Captures GPS, builds a Google Maps link, and prepares user-initiated SMS/share messages without false dispatch claims.</p>
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="section-title">Customer Testimonials</h2>
            <p className="section-sub">Feedback from everyday Coimbatore commuters (illustrative demo reviews).</p>
          </div>
        </div>
        <div className="grid-3">
          {TESTIMONIALS.map((tm) => (
            <div key={tm.name} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 3 }}>
                {[1, 2, 3, 4, 5].map((s) => <Star key={s} size={15} fill="#F28B24" color="#F28B24" />)}
              </div>
              <p style={{ fontSize: '0.92rem', color: 'var(--text)' }}>“{tm.quote}”</p>
              <div style={{ marginTop: 'auto' }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{tm.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>{tm.role}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="section">
        <div className="section-head">
          <div>
            <h2 className="section-title">Frequently Asked Questions</h2>
            <p className="section-sub">Clear answers on matching, safety, fares, AI mode, and database storage.</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {FAQS.map((f, idx) => (
            <div key={f.q} className="faq-item">
              <button className="faq-q" onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}>
                <span>{f.q}</span>
                <ChevronDown size={18} style={{ transform: openFaq === idx ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease', flexShrink: 0 }} />
              </button>
              {openFaq === idx && <div className="faq-a">{f.a}</div>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
