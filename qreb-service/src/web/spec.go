package web

type CommonResponse struct {
	ErrorCode int         `json:"error_code"`
	ErrorInfo string      `json:"error_info"`
	Data      interface{} `json:"data"`
}

func error2HttpStatus(code error) int {
	return 200
}

func anyRsp(errCode int, errInfo string, data interface{}) *CommonResponse {
	result := CommonResponse{}
	result.ErrorCode = errCode
	result.ErrorInfo = errInfo
	result.Data = data
	return &result
}

func OkRsp(data interface{}) *CommonResponse {
	return anyRsp(0, "", data)
}

func ErrRspWithData(err error, data interface{}) *CommonResponse {
	return anyRsp(-1, err.Error(), data)
}

func ErrRsp(err error) *CommonResponse {
	return ErrRspWithData(err, nil)
}
