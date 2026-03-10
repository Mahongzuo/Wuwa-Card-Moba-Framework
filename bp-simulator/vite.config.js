import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
    plugins: [
        {
            name: 'redirect-root-to-home',
            configureServer(server) {
                server.middlewares.use((req, res, next) => {
                    if (req.url === '/') {
                        res.writeHead(302, { Location: '/home.html' });
                        res.end();
                        return;
                    }
                    next();
                });
            }
        }
    ],
    build: {
        rollupOptions: {
            input: {
                home: resolve(__dirname, 'home.html'),
                index: resolve(__dirname, 'index.html'),
                moba: resolve(__dirname, 'moba.html')
            }
        }
    }
});
