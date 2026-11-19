package middlewares_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/synctest"
	"time"

	"github.com/eser/stack/pkg/ajan/httpfx"
	"github.com/eser/stack/pkg/ajan/httpfx/middlewares"
	"github.com/eser/stack/pkg/ajan/lib"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestResponseTimeMiddleware(t *testing.T) { //nolint:funlen
	t.Parallel()

	tests := []struct {
		name           string
		method         string
		path           string
		handler        httpfx.Handler
		expectedStatus int
		delay          time.Duration
	}{
		{
			name:   "fast_request",
			method: http.MethodGet,
			path:   "/test",
			handler: func(c *httpfx.Context) httpfx.Result {
				return c.Results.Ok()
			},
			expectedStatus: http.StatusNoContent,
			delay:          0,
		},
		{
			name:   "slow_request",
			method: http.MethodPost,
			path:   "/slow",
			handler: func(c *httpfx.Context) httpfx.Result {
				lib.SleepContext(c.Request.Context(), 100*time.Millisecond)

				return c.Results.Ok()
			},
			expectedStatus: http.StatusNoContent,
			delay:          100 * time.Millisecond,
		},
	}

	for _, tt := range tests { //nolint:varnamelen
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			// The bubble's clock moves only by the handler's sleep, so the
			// measured time is exact.
			synctest.Test(t, func(t *testing.T) {
				router := newTestRouter()
				router.Use(middlewares.ResponseTimeMiddleware())
				router.Route(tt.method+" "+tt.path, tt.handler)

				req := httptest.NewRequest(tt.method, tt.path, nil)
				responseRecorder := httptest.NewRecorder()
				router.GetMux().ServeHTTP(responseRecorder, req)

				assert.Equal(t, tt.expectedStatus, responseRecorder.Code)

				responseTime := responseRecorder.Header().Get(middlewares.ResponseTimeHeader)
				require.NotEmpty(t, responseTime)

				duration, err := time.ParseDuration(responseTime)
				require.NoError(t, err)

				assert.Equal(t, tt.delay, duration)
			})
		})
	}
}
