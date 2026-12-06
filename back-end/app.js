const express = require("express")
const bcrypt = require("bcryptjs")
const multer = require("multer")
const Service = require("./Service")
const { body, validationResult } = require("express-validator")
const cookieParser = require("cookie-parser")
const jwt = require("jsonwebtoken")
const passport = require("passport")
const { jwtStrategy, sessionCookieName } = require("./config/jwt-config")
const path = require("path")
const categories = require("./categories.json")
const users = require("./users.json")
const { SORT_OPTIONS, sortServices } = require("./serviceSort")

const User = require("./models/User")

const app = express()

const sessionSeconds = 60 * 60
const sessionCookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api"
}
const requireAuth = passport.authenticate("jwt", { session: false })

const storage = multer.diskStorage({
    destination: "uploads",
    filename: function (req,file,cb) {
        cb(null, `${Date.now()}${path.extname(file.originalname)}`)
    }
})

const upload = multer({storage: storage})

//make passport use jwt for authentication
passport.use(jwtStrategy)
app.use(express.json())
app.use(cookieParser())
//use passport middleware
app.use(passport.initialize())

app.use("/api/uploads", express.static("uploads"))

app.get("/api/services", async(req, res) => {
    const { sort } = req.query

    if (sort !== undefined && !SORT_OPTIONS.includes(sort)) {
        return res.status(400).json({ error: `Sort must be one of: ${SORT_OPTIONS.join(", ")}` })
    }
    // res.send("CampusMart Server is Running!")

    const databaseServices = await Service.find().lean()
    const serviceWithProviders = databaseServices.map(service => {
        const user = users.find(user => user.id === service.userId)

        return {
            ...service,
            provider: user ? user.full_name: service.provider
        }
    })
    res.json(sort ? sortServices(serviceWithProviders, sort) : serviceWithProviders)
})

app.get("/api/profile/:id", (req, res) => {
    const id = Number(req.params.id)
    const profile = users.find(p => p.id === id)
    
    if (!profile) {
        return res.status(404).json({ error: "Profile not found"})
    }

    res.json(profile)
})

app.put("/api/profile/:id", (req, res) => {
    const body = req.body ?? {}
    const id = Number(req.params.id)
    const profile = users.find(p => p.id === id)

    if (!profile) {
        return res.status(404).json({ error: "Profile not found"})
    }

    if (!Object.hasOwn(body, "full_name") || typeof body.full_name  !== "string"
        || body.full_name.trim() === "" || !Object.hasOwn(body, "email")
        || typeof body.email !== "string" || !body.email.includes("@")) {
        return res.status(400).json({ error: "Profile has missing/invalid fields"})       
    }

    profile.full_name = body.full_name
    if (body.bio !== undefined) profile["bio"] = body["bio"]
    if (body.university !== undefined) profile["university"] = body["university"]
    if (body.email !== undefined) profile["email"] = body["email"]
    if (body.profile_picture !== undefined) profile["profile_picture"] = body["profile_picture"]

    res.json(profile)
})

app.post("/api/services", upload.array("photos", 1), async (req, res) => {
    const newService = req.body
    
    if(req.is("multipart/form-data")) {
        newService.userId = Number(newService.userId)

        if (typeof newService.price === "string" && newService.price.trim() !== ""){
            newService.price = Number(newService.price)
        }
    }

    if (!newService.title){
        return res.status(400).json({error: "Title is required"})
    }

    if (!categories.includes(newService.category)){
        return res.status(400).json({error: "Category does not exist"})
    }

    const user = users.find(user => user.id === newService.userId)

    if(!user) {
        return res.status(400).json({error: "User does not exist"})
    }

    if (typeof newService.price !== "number" || newService.price < 0) {
        return res.status(400).json({error: "Price should be a nonnegative number"})
    }
    
    const databaseServices = await Service.find().lean()

    let nextId = 1
    for (const service of databaseServices) {
        if(service.id >= nextId){
            nextId = service.id + 1
        }
    }
    newService.id = nextId
    newService.createdAt = new Date().toISOString().slice(0, 10)
    newService.numReviews = 0
    newService.rating = null
    newService.status = "Active"
    newService.recent = true
    newService.availability = {
        days: [],
        startTime: "",
        endTime: ""
    }
    if (req.files && req.files.length > 0) {
        newService.workSample = "/api/uploads/" + req.files[0].filename
    }
    const savedService = await Service.create(newService)
    const responseService = savedService.toObject()
    responseService.provider = user.full_name
    res.json(responseService)
    // console.log(req.files)
})

//Registration routes
const registrationRules = [
    body("email")
        .isString().withMessage("Enter an email address.").bail()
        .trim()
        .isEmail().withMessage("Enter a valid email address.").bail()
        .matches(/\.edu$/i).withMessage("Enter a university .edu email address."),
    body("password")
        .isString().withMessage("Enter a password.").bail()
        .custom(password => password.length >= 8 && !bcrypt.truncates(password))
        .withMessage("Use at least 8 characters and at most 72 bytes for your password.")
]

app.post("/api/auth/register", registrationRules, async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg })
    }

    const { email, password } = req.body

    try{
        const passwordHash = await bcrypt.hash(password, 10)
        const user = await User.create({ email, passwordHash })
        res.status(201).json({ user: { email: user.email } })
    }catch(error){
        if (error.code === 11000) {
            return res.status(400).json({ error: "An account already exists for this email." })
        }
        return res.status(500).json({ error: "Could not create your account." })
    }
    
})

//Login routes
app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body ?? {}

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
        res.status(400)
        res.json({ error: "Enter an email and password." })
        return
    }

    const normalizedEmail = email.trim().toLowerCase()

    try {
        const user = await User.findOne({ email: normalizedEmail })

        if (!user || bcrypt.truncates(password) ||
            !(await bcrypt.compare(password, user.passwordHash))) {
            res.status(401)
            res.json({ error: "Invalid email or password" })
            return
        }

        const token = jwt.sign(
            { email: user.email },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                subject: String(user._id),
                expiresIn: sessionSeconds
            }
        )

        res.cookie(sessionCookieName, token, {
            ...sessionCookieOptions,
            maxAge: sessionSeconds * 1000
        })

        return res.status(200).json({ user: { email: user.email } })
    } catch (error) {
        return res.status(500).json({ error: "Could not log in." })
    }
})

//Logout routes
app.post("/api/auth/logout", (req, res) => {
    res.clearCookie(sessionCookieName, sessionCookieOptions)
    res.status(200).json({ success: true })
})

//check login session status
app.get("/api/auth/me", requireAuth, (req, res) => {
        res.set("Cache-Control", "no-store")
        res.json({ user: { email: req.user.email } })
    }
)

app.get("/api/categories", (req, res) => {
    res.json(categories)
})

app.use("/api/bookings", require("./bookingRoutes"))

module.exports = app
