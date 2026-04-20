const http = require('http');
const { parse } = require('url');

let posts = [];
let idCounter = 1;

const sendJSON = (res, statusCode, data) => {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
};

const notFound = (res) => {
    sendJSON(res, 404, { error: 'Not Found' });
};

const badRequest = (res, errors) => {
    sendJSON(res, 400, { errors });
};

const readBody = async (req) => {
    let body = '';
    for await (const chunk of req) {
        body += chunk.toString();
    }
    return body;
};

const validatePost = (post, isUpdate = false) => {
    const errors = [];

    if (!post.title || typeof post.title !== 'string' || post.title.length < 3 || post.title.length > 120) {
        errors.push('Title must be a string between 3 and 120 characters.');
    }

    if (!post.content || typeof post.content !== 'string' || post.content.length < 10) {
        errors.push('Content must be at least 10 characters.');
    }

    if (!post.author || typeof post.author !== 'string') {
        errors.push('Author is required.');
    }

    return errors;
};

const server = http.createServer(async (req, res) => {
    const { pathname, query } = parse(req.url, true);
    const method = req.method;


    if (method === 'GET' && pathname === '/posts') {
        let filtered = [...posts];

        if (query.q) {
            const q = query.q.toLowerCase();
            filtered = filtered.filter(
                p =>
                    p.title.toLowerCase().includes(q) ||
                    p.content.toLowerCase().includes(q)
            );
        }

        if (query.published === 'true' || query.published === 'false') {
            const isPublished = query.published === 'true';
            filtered = filtered.filter(p => p.published === isPublished);
        }

        return sendJSON(res, 200, filtered);
    }

    if (method === 'POST' && pathname === '/posts') {
        try {
            const body = await readBody(req);
            const data = JSON.parse(body);

            const errors = validatePost(data);
            if (errors.length) return badRequest(res, errors);

            const newPost = {
                id: idCounter++,
                title: data.title,
                content: data.content,
                author: data.author,
                published: typeof data.published === 'boolean' ? data.published : false,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };

            posts.push(newPost);
            return sendJSON(res, 201, newPost);
        } catch (err) {
            return sendJSON(res, 400, { error: 'Invalid JSON' });
        }
    }


    if (method === 'GET' && /^\/posts\/\d+$/.test(pathname)) {
        const id = Number(pathname.split('/')[2]);
        const post = posts.find(p => p.id === id);
        return post ? sendJSON(res, 200, post) : notFound(res);
    }


    if (method === 'PUT' && /^\/posts\/\d+$/.test(pathname)) {
        try {
            const id = Number(pathname.split('/')[2]);
            const index = posts.findIndex(p => p.id === id);
            if (index === -1) return notFound(res);

            const body = await readBody(req);
            const data = JSON.parse(body);

            const errors = validatePost(data);
            if (errors.length) return badRequest(res, errors);

            const updatedPost = {
                ...posts[index],
                title: data.title,
                content: data.content,
                author: data.author,
                published: typeof data.published === 'boolean' ? data.published : false,
                updatedAt: new Date().toISOString(),
            };

            posts[index] = updatedPost;
            return sendJSON(res, 200, updatedPost);
        } catch (err) {
            return sendJSON(res, 400, { error: 'Invalid JSON' });
        }
    }


    if (method === 'PATCH' && /^\/posts\/publish\/\d+$/.test(pathname)) {
        try {
            const id = Number(pathname.split('/')[3]);
            const post = posts.find(p => p.id === id);
            if (!post) return notFound(res);

            const body = await readBody(req);
            const data = JSON.parse(body);

            if (typeof data.published !== 'boolean') {
                return badRequest(res, ['"published" must be true or false']);
            }

            post.published = data.published;
            post.updatedAt = new Date().toISOString();

            return sendJSON(res, 200, post);
        } catch (err) {
            return sendJSON(res, 400, { error: 'Invalid JSON' });
        }
    }


    if (method === 'DELETE' && /^\/posts\/\d+$/.test(pathname)) {
        const id = Number(pathname.split('/')[2]);
        const index = posts.findIndex(p => p.id === id);
        if (index === -1) return notFound(res);

        posts.splice(index, 1);
        res.writeHead(204);
        res.end();
        return;
    }


    notFound(res);
});

server.listen(3002, () => {
    console.log('Server running at http://localhost:3002');
});
