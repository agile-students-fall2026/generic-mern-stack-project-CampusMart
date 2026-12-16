const Profile = require("./models/Profile")

async function findOrCreateProfile(user) {
    for (let attempt = 0; attempt<5; attempt++) {
        const existing = await Profile.findOne({ user: user.id})
        if (existing) return existing

        const last = await Profile.findOne().sort({ id: -1 })
        try {
            return await Profile.create({
                id: last ? last.id + 1 : 1,
                user: user.id,
                full_name: user.email.split("@")[0],
                email: user.email
            })
        } catch (error) {
            if (error.code !== 11000) throw error
        }
    }
    throw new Error("Could not create profile")
}
