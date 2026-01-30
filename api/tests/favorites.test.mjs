import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../index.js';

let authToken;
let testReportId;

beforeAll(async () => {
    // Login
    const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
            email: 'admin@craon.com',
            password: 'admin123'
        });

    if (loginResponse.body.data) {
        authToken = loginResponse.body.data.token;

        // Get a test report ID
        const reportsResponse = await request(app)
            .get('/api/reports/saved')
            .set('Authorization', `Bearer ${authToken}`);

        if (reportsResponse.body.data && reportsResponse.body.data.length > 0) {
            testReportId = reportsResponse.body.data[0].id;
        } else {
            console.warn('No saved reports found. Tests needing reportId will be skipped.');
        }
    } else {
        console.error('Test Login Failed:', loginResponse.body);
    }
});

describe('Favorites API', () => {
    describe('GET /user/favorites', () => {
        it('should return favorites list', async () => {
            const response = await request(app)
                .get('/user/favorites')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('favorites');
            expect(Array.isArray(response.body.data.favorites)).toBe(true);
        });

        it('should support pagination', async () => {
            const response = await request(app)
                .get('/user/favorites?page=0&pageSize=5')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.pageSize).toBe(5);
        });
    });

    describe('POST /user/favorites/:reportId', () => {
        it('should add report to favorites', async () => {
            if (!testReportId) {
                console.log('Skipping: No test report available');
                return;
            }

            const response = await request(app)
                .post(`/user/favorites/${testReportId}`)
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data.favorited).toBe(true);
        });

        it('should return 400 for invalid ID', async () => {
            const response = await request(app)
                .post('/user/favorites/invalid')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(400);
        });
    });

    describe('GET /user/favorites/:reportId/status', () => {
        it('should check favorite status', async () => {
            if (!testReportId) {
                console.log('Skipping: No test report available');
                return;
            }

            const response = await request(app)
                .get(`/user/favorites/${testReportId}/status`)
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('isFavorited');
            expect(typeof response.body.data.isFavorited).toBe('boolean');
        });
    });

    describe('DELETE /user/favorites/:reportId', () => {
        it('should remove report from favorites', async () => {
            if (!testReportId) {
                console.log('Skipping: No test report available');
                return;
            }

            const response = await request(app)
                .delete(`/user/favorites/${testReportId}`)
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
        });
    });

    describe('GET /user/recent', () => {
        it('should return recent views', async () => {
            const response = await request(app)
                .get('/user/recent')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('reports');
            expect(Array.isArray(response.body.data.reports)).toBe(true);
        });

        it('should support limit parameter', async () => {
            const response = await request(app)
                .get('/user/recent?limit=5')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.limit).toBe(5);
        });
    });

    describe('POST /user/recent/:reportId', () => {
        it('should record report view', async () => {
            if (!testReportId) {
                console.log('Skipping: No test report available');
                return;
            }

            const response = await request(app)
                .post(`/user/recent/${testReportId}`)
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
        });
    });
});
