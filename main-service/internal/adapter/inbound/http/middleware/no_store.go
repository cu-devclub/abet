package middleware

import "github.com/gin-gonic/gin"

// NoStore marks every response as per-user and uncacheable. Shared caches (Cloudflare) must not store it, and browsers
// must always revalidate with the server, so downloads never go stale. Handlers may still override the header.
func NoStore() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "private, no-store")
		c.Next()
	}
}
