import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import app from '../index.js'; // Adjust import as needed

let authToken;
let testUserId;
let notificationId;

beforeAll(async () => {
    // Login to get auth token
    const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
            email: 'admin@craon.com',
            password: 'admin123'
        });

    // If login fails, tests will fail appropriately
    if (loginResponse.body.data) {
        authToken = loginResponse.body.data.token;
        testUserId = loginResponse.body.data.user.id;
    } else {
        console.error('Test Login Failed:', loginResponse.body);
    }
});

describe('Notifications API', () => {
    describe('GET /notifications/unread/count', () => {
        it('should return unread count', async () => {
            const response = await request(app)
                .get('/notifications/unread/count')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('unreadCount');
            expect(typeof response.body.data.unreadCount).toBe('number');
        });

        it('should return 401 without auth token', async () => {
            const response = await request(app)
                .get('/notifications/unread/count');

            expect(response.status).toBe(401);
        });
    });

    describe('GET /notifications', () => {
        it('should return notifications list', async () => {
            const response = await request(app)
                .get('/notifications')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('notifications');
            expect(Array.isArray(response.body.data.notifications)).toBe(true);
            expect(response.body.data).toHaveProperty('total');
            expect(response.body.data).toHaveProperty('page');
            expect(response.body.data).toHaveProperty('pageSize');
        });

        it('should support pagination', async () => {
            const response = await request(app)
                .get('/notifications?page=0&pageSize=10')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.data.page).toBe(0);
            expect(response.body.data.pageSize).toBe(10);
        });

        it('should support unreadOnly filter', async () => {
            const response = await request(app)
                .get('/notifications?unreadOnly=true')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
        });
    });

    describe('POST /notifications/:id/read', () => {
        it('should mark notification as read', async () => {
            // First create a test notification (you may need to adjust this)
            // For now, skip if no notifications exist
            const listResponse = await request(app)
                .get('/notifications')
                .set('Authorization', `Bearer ${authToken}`);

            if (listResponse.body.data.notifications.length > 0) {
                notificationId = listResponse.body.data.notifications[0].id;

                const response = await request(app)
                    .post(`/notifications/${notificationId}/read`)
                    .set('Authorization', `Bearer ${authToken}`);

                expect(response.status).toBe(200);
                expect(response.body.success).toBe(true);
            }
        });

        it('should return 400 for invalid ID', async () => {
            const response = await request(app)
                .post('/notifications/invalid/read')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(400);
        });
    });

    describe('POST /notifications/read-all', () => {
        it('should mark all as read', async () => {
            const response = await request(app)
                .post('/notifications/read-all')
                .set('Authorization', `Bearer ${authToken}`);

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('updatedCount');
        });
    });
});
