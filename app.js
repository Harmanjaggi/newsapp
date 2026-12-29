const fs = require('fs');
const envPath = require('path').join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) return;
    const idx = trimmed.indexOf('=');
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim();
    if (!(k in process.env)) process.env[k] = v;
  });
}

const express = require('express')
const app = express()
const mustacheExpress = require('mustache-express')
const bodyParser = require('body-parser')
const pgp = require('pg-promise')()
const bcrypt = require('bcrypt')
const session = require('express-session')
const path = require('path')
const { log } = require('console')

const PORT = process.env.PORT || 3000
const SALT_ROUNDS = 10
const CONNECTION_STRING = process.env.DATABASE_URL

const VIEWS_PATH = path.join(__dirname, '/views')


// configuring view engine
app.engine('mustache', mustacheExpress(VIEWS_PATH + '/partials', '.mustache'))
app.set('views', VIEWS_PATH)
app.set('view engine', 'mustache')

app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-session-secret',
    resave: false,
    saveUninitialized: false,
}))
app.use(bodyParser.urlencoded({ extended: false }))

const db = pgp(CONNECTION_STRING)

app.get('/users/add-article', (req, res) =>
{
    res.render('add-article')
})

app.post('/users/add-article', (req, res) =>
{
    let title = req.body.title
    let description = req.body.description
    let userId = req.session.user.userId
    db.none('INSERT INTO articles(title,body, userId) VALUES($1, $2, $3)', [title, description, userId]).then(() =>
    {
        res.send("SUCCESS")
    })
})

app.get('/register', (req, res) =>
{
    res.render('register')
})

app.get('/login', (req, res) =>
{
    res.render('login')
})

app.get('/users/articles', (req, res) =>
{
    res.render('articles', { username: req.session.user.username })
})

app.post('/login', (req, res) =>
{
    let username = req.body.username
    let password = req.body.password

    db.oneOrNone('SELECT userid, username, password FROM users WHERE username = $1', [username]).then((user) =>
    {
        if (user)
        { // check for user's password
            bcrypt.compare(password, user.password, function (error, result)
            {
                if (result)
                {
                    // put username and userid in the session
                    if (req.session)
                    {
                        req.session.user = {
                            userId: user.userid,
                            username: user.username,
                        }
                    }
                    res.redirect('/users/articles')
                } else
                {
                    res.render('login', { message: 'Invalid username or password!' })
                }
            })
        } else
        { // user does not exist
            res.render('login', { message: 'Invalid username or password!' })
        }
    })
})

app.post('/register', (req, res) =>
{
    let username = req.body.username
    let password = req.body.password

    db.oneOrNone('SELECT userid FROM users WHERE username = $1', [username]).then((user) =>
    {
        if (user)
        {
            res.render('register', { message: "User name already exists!" })
        } else
        {
            // insert user into the users table
            bcrypt.hash(password, SALT_ROUNDS, function (error, hash)
            {
                if (error == null)
                {
                    db.none('INSERT INTO users(username,password) VALUES($1,$2)', [username, hash]).then(() =>
                    {
                        res.send('SUCCESS')
                    })
                }
            })

        }
    })
})

app.listen(PORT, () =>
{
    console.log('Server has started on ${PORT}');
})